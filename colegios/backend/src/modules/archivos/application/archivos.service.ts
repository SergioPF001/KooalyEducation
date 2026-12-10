import { Inject, Injectable, Logger } from '@nestjs/common';
import { In } from 'typeorm';
import type { Readable } from 'node:stream';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import {
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  administra,
  esAdmin,
  tieneAccesoAdministrativo,
} from '../../../shared/autorizacion/actor';
import { ALMACEN_ARCHIVOS, type AlmacenArchivos } from '../domain/almacen';
import { PoliticaArchivos } from '../domain/politica-archivos';
import { interpretarRango, type Tramo } from '../domain/rango';
import { RegistroGuardianes } from './registro-guardianes';
import { Archivo } from '../infrastructure/entities/archivo.entity';
import { flujoValidado } from './flujo-validado';

/**
 * Alta, lectura y baja de archivos.
 *
 * El servicio no sabe dónde acaba el contenido: habla con el puerto
 * `AlmacenArchivos` y con la política, y nada más. Eso es lo que permite que
 * pasar de una carpeta del disco a S3 no toque este archivo.
 *
 * Lo que sí es asunto suyo es la coherencia entre el contenido y su registro:
 * que no quede una fila apuntando a un archivo que no se escribió.
 */

export interface ArchivoResumen {
  id: string;
  nombre: string;
  mime: string;
  bytes: number;
  subidoEn: string;
  /** Dónde pedirlo. Siempre el backend, aunque detrás haya una URL firmada. */
  url: string;
}

export interface DatosDeSubida {
  ambito: string;
  nombreOriginal: string;
  mime: string;
  bytes: number;
  contenido: Readable;
}

export type ArchivoParaServir =
  | { tipo: 'redireccion'; url: string; archivo: Archivo }
  /** `tramo` nulo es el archivo entero. */
  | {
      tipo: 'flujo';
      contenido: Readable;
      archivo: Archivo;
      tramo: Tramo | null;
    }
  | { tipo: 'fuera-de-rango'; archivo: Archivo };

@Injectable()
export class ArchivosService {
  private readonly log = new Logger('Archivos');

  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly politica: PoliticaArchivos,
    private readonly guardianes: RegistroGuardianes,
    @Inject(ALMACEN_ARCHIVOS) private readonly almacen: AlmacenArchivos,
  ) {}

  /**
   * Guarda un archivo y deja su registro.
   *
   * El orden importa: primero el contenido, después la fila. Al revés, un
   * fallo al escribir dejaría una fila que promete un archivo inexistente, y
   * eso solo se descubre cuando alguien intenta descargarlo. Así, lo peor que
   * puede quedar es contenido sin fila —invisible, y que un barrido recoge—.
   */
  async subir(datos: DatosDeSubida, actor: Actor): Promise<ArchivoResumen> {
    this.politica.exigirAdmisible(datos.ambito, datos.mime, datos.bytes);
    this.politica.exigirNombre(datos.nombreOriginal);

    const guardado = await this.almacen.guardar({
      ambito: datos.ambito,
      nombreOriginal: datos.nombreOriginal,
      mime: datos.mime,
      contenido: flujoValidado(datos.contenido, this.politica, datos),
    });

    try {
      /* Con los bytes de verdad, los que salieron del flujo. */
      this.politica.exigirTamano(guardado.bytes, datos.ambito);
    } catch (problema) {
      await this.almacen.eliminar(guardado.clave);
      throw problema;
    }

    const archivo = this.uow.repositorio(Archivo).create({
      bucket: guardado.bucket,
      clave: guardado.clave,
      nombreOriginal: datos.nombreOriginal,
      mime: datos.mime,
      bytes: String(guardado.bytes),
      checksum: guardado.checksum,
      subidoPor: actor.usuarioId,
      ambito: datos.ambito,
      /*
       * Sin antivirus todavía, así que nace «limpio» y se puede descargar.
       * Cuando haya análisis esto pasa a «pendiente» y lo marca el consumidor
       * de la cola; el resto del código ya lo contempla, porque la descarga
       * comprueba el estado en vez de darlo por bueno.
       */
      estadoAnalisis: 'limpio' as const,
    });

    try {
      await this.uow.repositorio(Archivo).save(archivo);
    } catch (problema) {
      await this.almacen.eliminar(guardado.clave);
      throw problema;
    }
    this.log.debug(`${archivo.id} · ${datos.ambito} · ${guardado.bytes} B`);

    return this.aResumen(archivo);
  }

  /**
   * El archivo listo para servir.
   *
   * Devuelve la URL firmada si el almacén la sabe emitir, y el flujo si no.
   * Quien llama no elige: pregunta y sirve lo que haya. El día que exista S3,
   * el controlador empieza a redirigir sin que nadie lo toque.
   *
   * `rango` es la cabecera `Range` tal cual llegó. Con la redirección no se
   * mira: el proveedor de objetos sirve los tramos por su cuenta.
   */
  async paraServir(
    archivoId: string,
    actor: Actor,
    rango?: string,
  ): Promise<ArchivoParaServir> {
    const archivo = await this.buscar(archivoId);
    await this.exigirLectura(archivo, actor);

    if (!archivo.sePuedeDescargar) {
      throw new ReglaViolada(
        'El archivo todavía no pasó el análisis de seguridad',
        { estado: archivo.estadoAnalisis },
      );
    }

    const url = await this.almacen.urlFirmada(archivo.clave, 900);
    if (url) return { tipo: 'redireccion', url, archivo };

    const pedido = interpretarRango(rango, Number(archivo.bytes));
    if (pedido.tipo === 'insatisfacible') {
      return { tipo: 'fuera-de-rango', archivo };
    }

    const tramo = pedido.tipo === 'tramo' ? pedido.tramo : null;
    return {
      tipo: 'flujo',
      contenido: await this.almacen.leer(archivo.clave, tramo ?? undefined),
      archivo,
      tramo,
    };
  }

  /**
   * Borra el archivo y su registro.
   *
   * Orden inverso al de subir: primero la fila, después el contenido. Si falla
   * lo segundo queda contenido huérfano —recuperable— en vez de una fila que
   * apunta a nada.
   */
  async eliminar(archivoId: string, actor: Actor): Promise<void> {
    const archivo = await this.buscar(archivoId);
    this.exigirPropiedad(archivo, actor);

    await this.uow.ejecutar((gestor) =>
      gestor.getRepository(Archivo).softDelete({ id: archivoId }),
    );

    await this.almacen.eliminar(archivo.clave);
  }

  /** Metadatos sueltos, con la misma puerta que la descarga. */
  async fichaDe(archivoId: string, actor: Actor): Promise<ArchivoResumen> {
    const archivo = await this.buscar(archivoId);
    await this.exigirLectura(archivo, actor);
    return this.aResumen(archivo);
  }

  async buscar(archivoId: string): Promise<Archivo> {
    const archivo = await this.uow
      .repositorio(Archivo)
      .findOne({ where: { id: archivoId } });

    if (!archivo) throw new NoEncontrado('el archivo', archivoId);
    return archivo;
  }

  /**
   * Varios de una vez.
   *
   * Lo usan los adjuntos de un mensaje o de una entrega: sin esto, pintar una
   * conversación con diez adjuntos serían diez consultas.
   */
  async resumenDe(archivoIds: readonly string[]): Promise<ArchivoResumen[]> {
    if (archivoIds.length === 0) return [];

    const archivos = await this.uow
      .repositorio(Archivo)
      .find({ where: { id: In([...new Set(archivoIds)]) } });

    return archivos.map((a) => this.aResumen(a));
  }

  /**
   * Comprueba que los identificadores existan y estén subidos por el actor.
   *
   * Lo llaman mensajería y entregas antes de enlazar adjuntos: sin esto,
   * cualquiera podría adjuntar a su mensaje el identificador de un archivo
   * ajeno y leerlo al abrir su propia conversación.
   */
  async exigirPropios(
    archivoIds: readonly string[],
    actor: Actor,
  ): Promise<Archivo[]> {
    if (archivoIds.length === 0) return [];

    const unicos = [...new Set(archivoIds)];
    const archivos = await this.uow
      .repositorio(Archivo)
      .find({ where: { id: In(unicos) } });

    if (archivos.length !== unicos.length) {
      throw new NoEncontrado('alguno de los archivos');
    }

    for (const archivo of archivos) this.exigirPropiedad(archivo, actor);
    return archivos;
  }

  /** Solo una imagen subida por la propia cuenta en el ámbito de avatares se
   * puede convertir en su foto. La UI nunca envía una URL arbitraria. */
  async exigirAvatarPropio(archivoId: string, actor: Actor): Promise<Archivo> {
    const archivo = await this.buscar(archivoId);
    this.exigirPropiedad(archivo, actor);
    if (archivo.ambito !== 'avatares' || !archivo.mime.startsWith('image/')) {
      throw new ReglaViolada(
        'El archivo elegido no es una imagen de perfil válida',
      );
    }
    return archivo;
  }

  /**
   * Puerta de lectura.
   *
   * Quien lo subió y administración entran directo. Para el resto decide el
   * módulo que enlazó el archivo: el docente lee la entrega de su alumno, el
   * apoderado el adjunto de su conversación. Si nadie lo reconoce, «no
   * existe» —y no «prohibido»—, que es lo que evita confirmar a quien va
   * probando identificadores que ahí hay algo.
   */
  private async exigirLectura(archivo: Archivo, actor: Actor): Promise<void> {
    if (
      archivo.subidoPor === actor.usuarioId ||
      /* Los módulos administrativos con alcance institucional ya pueden ver
         la ficha de esas personas; permitir su avatar conserva esa misma
         autorización al cargarlo como blob privado. */
      (archivo.ambito === 'avatares' && tieneAccesoAdministrativo(actor)) ||
      this.administraArchivo(archivo, actor)
    )
      return;
    if (await this.guardianes.alguienPermite(archivo.id, actor)) return;

    throw new NoEncontrado('el archivo', archivo.id);
  }

  private exigirPropiedad(archivo: Archivo, actor: Actor): void {
    /* Solo quien lo subió, o administración: un alumno no debería poder
       retirar ni reutilizar el adjunto de la tarea de otro. */
    if (
      archivo.subidoPor !== actor.usuarioId &&
      !this.administraArchivo(archivo, actor)
    ) {
      throw new NoEncontrado('el archivo', archivo.id);
    }
  }

  /** Un acceso delegado a pagos o anuncios no autoriza adjuntos privados de
   * mensajería ni entregas de otro módulo. Los demás casos pasan por guardianes. */
  private administraArchivo(archivo: Archivo, actor: Actor): boolean {
    if (esAdmin(actor)) return true;
    if (archivo.ambito === 'mensajes') return administra(actor, 'mensajeria');
    if (archivo.ambito === 'contenido')
      return administra(actor, 'aulas', 'cursos', 'anuncios');
    if (archivo.ambito === 'entregas')
      return administra(actor, 'aulas', 'cursos');
    if (archivo.ambito === 'anuncios') return administra(actor, 'anuncios');
    return false;
  }

  private aResumen(archivo: Archivo): ArchivoResumen {
    return {
      id: archivo.id,
      nombre: archivo.nombreOriginal,
      mime: archivo.mime,
      bytes: Number(archivo.bytes),
      subidoEn: archivo.creadoEn.toISOString(),
      /* Ruta del backend y no del almacén: con disco local no hay otra, y con
         S3 este mismo endpoint redirigirá a la URL firmada. El portal usa
         siempre la misma dirección y no se entera del cambio. */
      url: `/archivos/${archivo.id}`,
    };
  }
}
