import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { CacheService } from '../../../shared/cache/cache.service';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';

/** `tarjeta`: imagen, título, texto y botón. `imagen`: solo el cartel. */
export const DISENOS = ['tarjeta', 'imagen'] as const;
export type Diseno = (typeof DISENOS)[number];

/** Dónde va la imagen en la tarjeta. */
export const POSICIONES = ['izquierda', 'derecha', 'fondo'] as const;
export type PosicionImagen = (typeof POSICIONES)[number];

/** Lo que ve un alumno o un docente: el cartel, sin nada de administración. */
export interface AnuncioVigente {
  id: string;
  diseno: Diseno;
  posicionImagen: PosicionImagen;
  titulo: string;
  descripcion: string;
  textoBoton: string | null;
  enlace: string | null;
  imagenArchivoId: string | null;
  /**
   * Dónde va cada pieza: 0–100 en cada eje, sobre el espacio libre del
   * anuncio. El botón se ubica en los dos diseños; la imagen y el texto, solo
   * en la tarjeta.
   */
  botonX: number;
  botonY: number;
  imagenX: number;
  imagenY: number;
  /** Alto de la imagen de la tarjeta, en % del alto útil del anuncio. */
  imagenTam: number;
  textoX: number;
  textoY: number;
  /** Ancho del bloque de título y descripción, en % del ancho del anuncio. */
  textoAncho: number;
  /** El difuminado de la tarjeta. Color nulo es el azul del proyecto. */
  fondoColor: string | null;
  fondoIntensidad: number;
  fondoAlcance: number;
  fondoSuavidad: number;
  fondoX: number;
  fondoY: number;
}

export type EstadoAnuncio = 'publicado' | 'programado' | 'vencido' | 'pausado';

/** Lo que ve administración: el cartel con su vigencia y su estado de hoy. */
export interface AnuncioAdmin extends AnuncioVigente {
  desde: string;
  /** Nulo es «sin fecha de fin». */
  hasta: string | null;
  activo: boolean;
  orden: number;
  estado: EstadoAnuncio;
}

export interface DatosAnuncio {
  diseno: Diseno;
  posicionImagen?: PosicionImagen;
  titulo: string;
  descripcion?: string;
  textoBoton?: string | null;
  enlace?: string | null;
  imagenArchivoId?: string | null;
  botonX?: number;
  botonY?: number;
  imagenX?: number;
  imagenY?: number;
  imagenTam?: number;
  textoX?: number;
  textoY?: number;
  textoAncho?: number;
  fondoColor?: string | null;
  fondoIntensidad?: number;
  fondoAlcance?: number;
  fondoSuavidad?: number;
  fondoX?: number;
  fondoY?: number;
  desde: string;
  hasta?: string | null;
  activo?: boolean;
}

const COLUMNAS_VIGENTE = `
  id, diseno, posicion_imagen AS "posicionImagen", titulo, descripcion,
  texto_boton AS "textoBoton", enlace,
  imagen_archivo_id AS "imagenArchivoId",
  boton_x AS "botonX", boton_y AS "botonY",
  imagen_x AS "imagenX", imagen_y AS "imagenY", imagen_tam AS "imagenTam",
  texto_x AS "textoX", texto_y AS "textoY", texto_ancho AS "textoAncho",
  fondo_color AS "fondoColor", fondo_intensidad AS "fondoIntensidad",
  fondo_alcance AS "fondoAlcance", fondo_suavidad AS "fondoSuavidad",
  fondo_x AS "fondoX", fondo_y AS "fondoY"`;

const COLUMNAS = `${COLUMNAS_VIGENTE},
  desde::text AS desde, hasta::text AS hasta, activo, orden`;

/** «Hoy» en Lima, como `YYYY-MM-DD`: la vigencia es por días del colegio. */
const hoyEnLima = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

/** Un entero entre `min` y `max`; sin valor, el de omisión. */
const acotar = (
  valor: number | undefined,
  omision: number,
  min: number,
  max: number,
) => Math.round(Math.min(max, Math.max(min, valor ?? omision)));

function estadoDe(a: Omit<AnuncioAdmin, 'estado'>, hoy: string): EstadoAnuncio {
  if (!a.activo) return 'pausado';
  if (a.desde > hoy) return 'programado';
  if (a.hasta && a.hasta < hoy) return 'vencido';
  return 'publicado';
}

/**
 * La cartelera de los portales.
 *
 * Los anuncios son los mismos para alumnos, docentes y padres. Cada quien
 * puede esconderlos en su navegador; para todos los quita administración, o
 * caducan solos. Lo que lee
 * cada cuenta al abrir su inicio es la lista de vigentes, igual para todo el
 * colegio durante el día: va en caché por colegio y fecha, y cada escritura
 * la tira. El aviso de tiempo real llega a todas las cuentas conectadas, así
 * un anuncio nuevo aparece sin recargar.
 */
@Injectable()
export class CarteleraService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
  ) {}

  /** Los anuncios vigentes hoy del colegio de quien pregunta. */
  async vigentes(actor: Actor): Promise<AnuncioVigente[]> {
    const hoy = hoyEnLima();
    return this.cache.envolver({
      lectura: 'panel:cartelera',
      de: { cartelera: actor.institucionId },
      partes: [actor.institucionId, hoy],
      cargar: () =>
        this.bd.consultar<AnuncioVigente>(
          `SELECT ${COLUMNAS_VIGENTE}
             FROM anuncios_portal
            WHERE institucion_id = $1 AND eliminado_en IS NULL AND activo
              AND desde <= $2::date AND (hasta IS NULL OR hasta >= $2::date)
            ORDER BY orden, creado_en`,
          [actor.institucionId, hoy],
        ),
    });
  }

  /** Todos los anuncios del colegio, con su estado de hoy: la lista del panel. */
  async listar(actor: Actor): Promise<AnuncioAdmin[]> {
    const filas = await this.bd.consultar<Omit<AnuncioAdmin, 'estado'>>(
      `SELECT ${COLUMNAS}
         FROM anuncios_portal
        WHERE institucion_id = $1 AND eliminado_en IS NULL
        ORDER BY orden, creado_en`,
      [actor.institucionId],
    );
    const hoy = hoyEnLima();
    return filas.map((a) => ({ ...a, estado: estadoDe(a, hoy) }));
  }

  async crear(actor: Actor, datos: DatosAnuncio): Promise<AnuncioAdmin> {
    const limpio = this.validar(datos);
    if (limpio.imagenArchivoId) {
      await this.exigirImagen(limpio.imagenArchivoId, actor);
    }

    const id = uuidv7();
    await this.uow.ejecutar(async (gestor) => {
      /* Al final de la fila: el orden de los demás no se mueve. */
      await gestor.query(
        `INSERT INTO anuncios_portal
           (id, institucion_id, diseno, posicion_imagen, titulo, descripcion,
            texto_boton, enlace, imagen_archivo_id, desde, hasta, activo, orden,
            creado_por, boton_x, boton_y, imagen_x, imagen_y, imagen_tam,
            texto_x, texto_y, texto_ancho, fondo_color, fondo_intensidad,
            fondo_alcance, fondo_suavidad, fondo_x, fondo_y)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                 (SELECT COALESCE(MAX(orden), 0) + 1 FROM anuncios_portal
                   WHERE institucion_id = $2 AND eliminado_en IS NULL),
                 $13, $14, $15, $16, $17, $18, $19, $20, $21,
                 $22, $23, $24, $25, $26, $27)`,
        [
          id,
          actor.institucionId,
          limpio.diseno,
          limpio.posicionImagen,
          limpio.titulo,
          limpio.descripcion,
          limpio.textoBoton,
          limpio.enlace,
          limpio.imagenArchivoId,
          limpio.desde,
          limpio.hasta,
          limpio.activo,
          actor.usuarioId,
          limpio.botonX,
          limpio.botonY,
          limpio.imagenX,
          limpio.imagenY,
          limpio.imagenTam,
          limpio.textoX,
          limpio.textoY,
          limpio.textoAncho,
          ...this.fondo(limpio),
        ],
      );
      await this.avisar(actor, id);
    });
    await this.cache.invalidar('cartelera.modificada', {
      cartelera: actor.institucionId,
    });

    return this.uno(actor, id);
  }

  async editar(
    actor: Actor,
    id: string,
    datos: DatosAnuncio,
  ): Promise<AnuncioAdmin> {
    const actual = await this.uno(actor, id);
    const limpio = this.validar(datos);
    if (
      limpio.imagenArchivoId &&
      limpio.imagenArchivoId !== actual.imagenArchivoId
    ) {
      await this.exigirImagen(limpio.imagenArchivoId, actor);
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE anuncios_portal
            SET diseno = $2, posicion_imagen = $3, titulo = $4, descripcion = $5,
                texto_boton = $6, enlace = $7, imagen_archivo_id = $8,
                desde = $9, hasta = $10, activo = $11, boton_x = $12, boton_y = $13,
                imagen_x = $14, imagen_y = $15, imagen_tam = $16,
                texto_x = $17, texto_y = $18, texto_ancho = $19,
                fondo_color = $20, fondo_intensidad = $21, fondo_alcance = $22,
                fondo_suavidad = $23, fondo_x = $24, fondo_y = $25,
                actualizado_en = now()
          WHERE id = $1`,
        [
          id,
          limpio.diseno,
          limpio.posicionImagen,
          limpio.titulo,
          limpio.descripcion,
          limpio.textoBoton,
          limpio.enlace,
          limpio.imagenArchivoId,
          limpio.desde,
          limpio.hasta,
          limpio.activo,
          limpio.botonX,
          limpio.botonY,
          limpio.imagenX,
          limpio.imagenY,
          limpio.imagenTam,
          limpio.textoX,
          limpio.textoY,
          limpio.textoAncho,
          ...this.fondo(limpio),
        ],
      );
      /* La imagen que se reemplazó ya no la enlaza nadie: se retira y el
         barrido de archivos recoge su contenido pasado el plazo. */
      if (
        actual.imagenArchivoId &&
        actual.imagenArchivoId !== limpio.imagenArchivoId
      ) {
        await gestor.query(
          `UPDATE archivos SET eliminado_en = now() WHERE id = $1 AND eliminado_en IS NULL`,
          [actual.imagenArchivoId],
        );
      }
      await this.avisar(actor, id);
    });
    await this.cache.invalidar('cartelera.modificada', {
      cartelera: actor.institucionId,
    });

    return this.uno(actor, id);
  }

  async eliminar(actor: Actor, id: string): Promise<void> {
    const actual = await this.uno(actor, id);
    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE anuncios_portal SET eliminado_en = now(), actualizado_en = now() WHERE id = $1`,
        [id],
      );
      if (actual.imagenArchivoId) {
        await gestor.query(
          `UPDATE archivos SET eliminado_en = now() WHERE id = $1 AND eliminado_en IS NULL`,
          [actual.imagenArchivoId],
        );
      }
      await this.avisar(actor, id);
    });
    await this.cache.invalidar('cartelera.modificada', {
      cartelera: actor.institucionId,
    });
  }

  /** El orden del carrusel: llega la lista entera, como en las áreas. */
  async ordenar(actor: Actor, ids: readonly string[]): Promise<void> {
    const vigentes = await this.bd.consultar<{ id: string }>(
      `SELECT id FROM anuncios_portal WHERE institucion_id = $1 AND eliminado_en IS NULL`,
      [actor.institucionId],
    );
    const conocidos = new Set(vigentes.map((a) => a.id));
    if (
      ids.length !== conocidos.size ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !conocidos.has(id))
    ) {
      throw new Conflicto(
        'La lista de anuncios cambió mientras se ordenaba: volvé a intentarlo',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE anuncios_portal a SET orden = o.n, actualizado_en = now()
           FROM unnest($1::uuid[]) WITH ORDINALITY AS o(id, n)
          WHERE a.id = o.id`,
        [ids],
      );
      await this.avisar(actor, ids[0] ?? actor.institucionId);
    });
    await this.cache.invalidar('cartelera.modificada', {
      cartelera: actor.institucionId,
    });
  }

  private async uno(actor: Actor, id: string): Promise<AnuncioAdmin> {
    const fila = await this.bd.uno<Omit<AnuncioAdmin, 'estado'>>(
      `SELECT ${COLUMNAS} FROM anuncios_portal
        WHERE id = $1 AND institucion_id = $2 AND eliminado_en IS NULL`,
      [id, actor.institucionId],
    );
    if (!fila) throw new NoEncontrado('el anuncio', id);
    return { ...fila, estado: estadoDe(fila, hoyEnLima()) };
  }

  /**
   * Las reglas de cada diseño.
   *
   *  · Tarjeta: el título se ve, y el botón lleva texto y enlace o nada.
   *  · Solo imagen: la imagen es obligatoria —es todo el anuncio—. Puede
   *    llevar un botón encima, en la posición que se elija, y entonces
   *    necesita enlace; sin botón, el enlace —si lo hay— se abre al pulsar
   *    el cartel. El título no se ve, pero se pide igual: lo lee quien usa
   *    lector de pantalla y es como se reconoce el anuncio en la lista.
   */
  private validar(datos: DatosAnuncio) {
    const titulo = datos.titulo.replace(/\s+/g, ' ').trim();
    if (titulo.length < 3) {
      throw new ReglaViolada('El título necesita al menos tres letras');
    }

    const esImagen = datos.diseno === 'imagen';
    const textoBoton = datos.textoBoton?.trim() || null;
    const enlace = datos.enlace?.trim() || null;

    if (esImagen && !datos.imagenArchivoId) {
      throw new ReglaViolada('Un anuncio de solo imagen necesita su imagen');
    }
    /* En la tarjeta, botón y enlace van juntos; en el cartel de solo imagen
       puede haber enlace sin botón —se pulsa la imagen—, pero no botón sin
       enlace. */
    if (textoBoton !== null && enlace === null) {
      throw new ReglaViolada(
        'El botón necesita a dónde llevar: falta el enlace',
      );
    }
    if (!esImagen && textoBoton === null && enlace !== null) {
      throw new ReglaViolada(
        'El botón necesita un texto y un enlace, o ninguno de los dos',
      );
    }
    if (enlace && !/^(https?:\/\/|\/)/.test(enlace)) {
      throw new ReglaViolada(
        'El enlace tiene que empezar con https:// o con /',
      );
    }

    const hasta = datos.hasta ?? null;
    if (hasta && hasta < datos.desde) {
      throw new ReglaViolada(
        'La fecha de fin no puede ser anterior a la de inicio',
      );
    }

    return {
      diseno: datos.diseno,
      posicionImagen: datos.posicionImagen ?? 'izquierda',
      titulo,
      descripcion: esImagen ? '' : (datos.descripcion?.trim() ?? ''),
      textoBoton,
      enlace,
      imagenArchivoId: datos.imagenArchivoId ?? null,
      botonX: acotar(datos.botonX, 0, 0, 100),
      botonY: acotar(datos.botonY, 100, 0, 100),
      imagenX: acotar(datos.imagenX, 0, 0, 100),
      imagenY: acotar(datos.imagenY, 50, 0, 100),
      imagenTam: acotar(datos.imagenTam, 55, 20, 100),
      textoX: acotar(datos.textoX, 50, 0, 100),
      textoY: acotar(datos.textoY, 10, 0, 100),
      textoAncho: acotar(datos.textoAncho, 72, 20, 100),
      fondoColor: datos.fondoColor ? datos.fondoColor.toLowerCase() : null,
      fondoIntensidad: acotar(datos.fondoIntensidad, 30, 0, 100),
      fondoAlcance: acotar(datos.fondoAlcance, 50, 10, 100),
      fondoSuavidad: acotar(datos.fondoSuavidad, 100, 0, 100),
      fondoX: acotar(datos.fondoX, 100, 0, 100),
      fondoY: acotar(datos.fondoY, 80, 0, 100),
      desde: datos.desde,
      hasta,
      activo: datos.activo ?? true,
    };
  }

  /** Las columnas del difuminado, en el orden en que van en las consultas. */
  private fondo(limpio: ReturnType<CarteleraService['validar']>) {
    return [
      limpio.fondoColor,
      limpio.fondoIntensidad,
      limpio.fondoAlcance,
      limpio.fondoSuavidad,
      limpio.fondoX,
      limpio.fondoY,
    ];
  }

  /** La imagen tiene que ser una imagen, y subida por quien publica. */
  private async exigirImagen(archivoId: string, actor: Actor): Promise<void> {
    const archivo = await this.bd.uno<{ mime: string; subidoPor: string }>(
      `SELECT mime, subido_por AS "subidoPor" FROM archivos
        WHERE id = $1 AND eliminado_en IS NULL`,
      [archivoId],
    );
    if (!archivo || archivo.subidoPor !== actor.usuarioId) {
      throw new NoEncontrado('la imagen', archivoId);
    }
    if (!archivo.mime.startsWith('image/')) {
      throw new ReglaViolada(
        'El anuncio lleva una imagen, no otro tipo de archivo',
      );
    }
  }

  private avisar(actor: Actor, id: string): Promise<void> {
    return this.publicador.publicar(
      evento(
        EVENTOS.CarteleraActualizada,
        'anuncio_portal',
        id,
        { institucionId: actor.institucionId },
        actor.usuarioId,
      ),
    );
  }
}
