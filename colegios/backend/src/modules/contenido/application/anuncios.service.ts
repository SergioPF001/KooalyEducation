import { Injectable } from '@nestjs/common';
import { In, IsNull, Not } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { Despachador } from '../../../shared/eventos/despachador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import {
  AnuncioCurso,
  AnuncioLectura,
} from '../infrastructure/entities/anuncio.entity';
import { Unidad } from '../infrastructure/entities/contenido.entity';
import { ArchivosService } from '../../archivos/application/archivos.service';

/** Un aviso tal como lo pinta el portal, con el estado de lectura de quien pide. */
export interface AnuncioVisto {
  id: string;
  unidadId: string | null;
  titulo: string;
  cuerpo: unknown[];
  publicadoEn: string | null;
  creadoEn: string;
  leido: boolean;
}

/** El aviso sin su cuerpo: lo que hace falta para listarlo, no para leerlo. */
export type AnuncioResumen = Omit<AnuncioVisto, 'cuerpo'>;

/**
 * Avisos del docente a su curso.
 *
 * Vive en `contenido` porque es material que el docente publica a su clase,
 * igual que una lección: mismo público, mismas reglas de quién puede escribir.
 * Lo que cambia es que no forma parte del temario, así que no cuelga de una
 * unidad ni entra en el avance del alumno.
 */
@Injectable()
export class AnunciosService {
  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly despachador: Despachador,
    private readonly alcance: AlcanceService,
    private readonly archivos: ArchivosService,
  ) {}

  /**
   * Los avisos de un curso.
   *
   * El docente ve también sus borradores; el alumno, solo lo publicado. Un
   * borrador visible para el alumno sería un aviso a medio escribir tomado por
   * bueno.
   */
  async deAsignacion(
    asignacionId: string,
    actor: Actor,
  ): Promise<AnuncioVisto[]> {
    return this.listar(asignacionId, actor, true);
  }

  /**
   * El índice de avisos, sin el texto.
   *
   * Es lo que necesita el temario para pintar cada aviso y marcar los que no
   * se han leído; el cuerpo se pide al abrir uno con `detalle`. Un curso con
   * cien avisos no manda cien textos a cada alumno que entra.
   */
  async resumenDeAsignacion(
    asignacionId: string,
    actor: Actor,
  ): Promise<AnuncioResumen[]> {
    const avisos = await this.listar(asignacionId, actor, false);
    return avisos.map((aviso) => ({
      id: aviso.id,
      unidadId: aviso.unidadId,
      titulo: aviso.titulo,
      publicadoEn: aviso.publicadoEn,
      creadoEn: aviso.creadoEn,
      leido: aviso.leido,
    }));
  }

  /** Un aviso completo. Lo ajeno o sin publicar responde «no existe». */
  async detalle(anuncioId: string, actor: Actor): Promise<AnuncioVisto> {
    const anuncio = await this.buscar(anuncioId);
    await this.exigirAcceso(anuncio.asignacionId, actor, anuncioId);

    if (
      !anuncio.publicadoEn &&
      !(await this.puedeEditar(anuncio.asignacionId, actor))
    ) {
      throw new NoEncontrado('el anuncio', anuncioId);
    }

    const lectura = await this.uow.repositorio(AnuncioLectura).findOne({
      where: { anuncioId: anuncio.id, usuarioId: actor.usuarioId },
    });

    return {
      id: anuncio.id,
      unidadId: anuncio.unidadId,
      titulo: anuncio.titulo,
      cuerpo: anuncio.cuerpo,
      publicadoEn: anuncio.publicadoEn?.toISOString() ?? null,
      creadoEn: anuncio.creadoEn.toISOString(),
      leido: lectura !== null,
    };
  }

  private async listar(
    asignacionId: string,
    actor: Actor,
    conCuerpo: boolean,
  ): Promise<AnuncioVisto[]> {
    await this.alcance.exigirAccesoAsignacion(actor, asignacionId);
    const esDelDocente = await this.puedeEditar(asignacionId, actor);

    const anuncios = await this.uow.repositorio(AnuncioCurso).find({
      ...(conCuerpo
        ? {}
        : {
            /* Con objeto y no con lista de nombres: TypeORM 1 rechaza la
               lista, y el curso entero dejaba de cargar. */
            select: {
              id: true,
              unidadId: true,
              titulo: true,
              publicadoEn: true,
              creadoEn: true,
            },
          }),
      where: {
        asignacionId,
        eliminadoEn: IsNull(),
        ...(esDelDocente ? {} : { publicadoEn: Not(IsNull()) }),
      },
      order: { creadoEn: 'DESC' },
      take: 100,
    });

    if (anuncios.length === 0) return [];

    /* Las lecturas de esta persona en una sola consulta: una por aviso serían
       tantos viajes como avisos tenga el curso. */
    const leidos = await this.uow.repositorio(AnuncioLectura).find({
      where: {
        anuncioId: In(anuncios.map((a) => a.id)),
        usuarioId: actor.usuarioId,
      },
    });
    const vistos = new Set(leidos.map((l) => l.anuncioId));

    return anuncios.map((a) => ({
      id: a.id,
      unidadId: a.unidadId,
      titulo: a.titulo,
      cuerpo: conCuerpo ? a.cuerpo : [],
      publicadoEn: a.publicadoEn?.toISOString() ?? null,
      creadoEn: a.creadoEn.toISOString(),
      leido: vistos.has(a.id),
    }));
  }

  async crear(
    datos: {
      asignacionId: string;
      unidadId?: string;
      titulo: string;
      cuerpo?: unknown[];
    },
    actor: Actor,
  ): Promise<AnuncioCurso> {
    await this.exigirDocente(datos.asignacionId, actor);
    if (datos.unidadId)
      await this.exigirUnidadDelCurso(datos.unidadId, datos.asignacionId);

    const creado = await this.uow.ejecutar(async (gestor) => {
      const anuncio = gestor.getRepository(AnuncioCurso).create({
        asignacionId: datos.asignacionId,
        unidadId: datos.unidadId ?? null,
        titulo: datos.titulo,
        cuerpo: await this.depurarCuerpo(datos.cuerpo ?? [], actor),
        /* Nace en borrador, como las lecciones: se redacta y se publica cuando
           está listo. */
        publicadoEn: null,
      });

      await gestor.getRepository(AnuncioCurso).save(anuncio);

      await this.publicador.publicar(
        evento(EVENTOS.AnuncioCreado, 'anuncio', anuncio.id, {
          anuncioId: anuncio.id,
          asignacionId: datos.asignacionId,
          unidadId: anuncio.unidadId,
        }),
      );

      return anuncio;
    });

    void this.despachador.barrer();
    return creado;
  }

  async editar(
    anuncioId: string,
    cambios: { unidadId?: string | null; titulo?: string; cuerpo?: unknown[] },
    actor: Actor,
  ): Promise<AnuncioCurso> {
    const anuncio = await this.buscar(anuncioId);
    await this.exigirDocente(anuncio.asignacionId, actor);

    if (cambios.unidadId) {
      await this.exigirUnidadDelCurso(cambios.unidadId, anuncio.asignacionId);
    }

    if (cambios.unidadId !== undefined) anuncio.unidadId = cambios.unidadId;
    if (cambios.titulo !== undefined) anuncio.titulo = cambios.titulo;
    if (cambios.cuerpo !== undefined) {
      anuncio.cuerpo = await this.depurarCuerpo(cambios.cuerpo, actor);
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(AnuncioCurso).save(anuncio);

      await this.publicador.publicar(
        evento(EVENTOS.AnuncioEditado, 'anuncio', anuncio.id, {
          anuncioId: anuncio.id,
          asignacionId: anuncio.asignacionId,
          unidadId: anuncio.unidadId,
        }),
      );
    });

    void this.despachador.barrer();
    return anuncio;
  }

  async publicar(
    anuncioId: string,
    publicado: boolean,
    actor: Actor,
  ): Promise<AnuncioCurso> {
    const anuncio = await this.buscar(anuncioId);
    await this.exigirDocente(anuncio.asignacionId, actor);

    anuncio.publicadoEn = publicado ? new Date() : null;

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(AnuncioCurso).save(anuncio);

      await this.publicador.publicar(
        evento(EVENTOS.AnuncioPublicado, 'anuncio', anuncio.id, {
          anuncioId: anuncio.id,
          asignacionId: anuncio.asignacionId,
          publicado,
        }),
      );
    });

    void this.despachador.barrer();
    return anuncio;
  }

  async eliminar(anuncioId: string, actor: Actor): Promise<void> {
    const anuncio = await this.buscar(anuncioId);
    await this.exigirDocente(anuncio.asignacionId, actor);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(AnuncioCurso).softDelete({ id: anuncioId });

      await this.publicador.publicar(
        evento(EVENTOS.AnuncioEliminado, 'anuncio', anuncioId, {
          anuncioId,
          asignacionId: anuncio.asignacionId,
        }),
      );
    });

    void this.despachador.barrer();
  }

  /**
   * Marca el aviso como leído por quien lo pide.
   *
   * Idempotente: volver a abrir un aviso ya leído no debe fallar ni mover la
   * fecha, que es lo que pasaría insertando sin comprobar.
   */
  async marcarLeido(anuncioId: string, actor: Actor): Promise<void> {
    const anuncio = await this.buscar(anuncioId);
    await this.exigirAcceso(anuncio.asignacionId, actor, anuncioId);

    const repo = this.uow.repositorio(AnuncioLectura);
    const previa = await repo.findOne({
      where: { anuncioId: anuncio.id, usuarioId: actor.usuarioId },
    });
    if (previa) return;

    await repo.save(
      repo.create({
        anuncioId: anuncio.id,
        usuarioId: actor.usuarioId,
        leidoEn: new Date(),
      }),
    );
  }

  private async buscar(anuncioId: string): Promise<AnuncioCurso> {
    const anuncio = await this.uow
      .repositorio(AnuncioCurso)
      .findOne({ where: { id: anuncioId } });
    if (!anuncio) throw new NoEncontrado('el anuncio', anuncioId);
    return anuncio;
  }

  private async exigirUnidadDelCurso(
    unidadId: string,
    asignacionId: string,
  ): Promise<void> {
    const unidad = await this.uow.repositorio(Unidad).findOne({
      where: { id: unidadId, asignacionId, eliminadoEn: IsNull() },
    });
    if (!unidad) throw new NoEncontrado('el bimestre', unidadId);
  }

  /** Quien no pertenece al curso no debe ni saber que el aviso existe. */
  private async exigirAcceso(
    asignacionId: string,
    actor: Actor,
    anuncioId: string,
  ): Promise<void> {
    try {
      await this.alcance.exigirAccesoAsignacion(actor, asignacionId);
    } catch (error) {
      if (error instanceof SinPermiso) {
        throw new NoEncontrado('el anuncio', anuncioId);
      }
      throw error;
    }
  }

  private async exigirDocente(
    asignacionId: string,
    actor: Actor,
  ): Promise<void> {
    if (!(await this.puedeEditar(asignacionId, actor))) {
      throw new SinPermiso('No dictas ese curso');
    }
  }

  private async puedeEditar(
    asignacionId: string,
    actor: Actor,
  ): Promise<boolean> {
    if (administra(actor, 'aulas', 'cursos', 'anuncios')) return true;
    if (!actor.docenteId) return false;

    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId } });

    return asignacion?.docenteId === actor.docenteId;
  }

  /**
   * Los adjuntos de un anuncio no son rutas ni bytes: son solo referencias a
   * archivos que el propio actor ya subió al ámbito de contenido. Además de
   * impedir que se enlace un archivo ajeno, esta copia selectiva evita que un
   * cliente guarde propiedades que ningún lector conoce.
   */
  private async depurarCuerpo(
    cuerpo: unknown[],
    actor: Actor,
  ): Promise<unknown[]> {
    const normalizado: Array<Record<string, unknown>> = [];
    const ids: string[] = [];
    /* Algunos clientes anteriores agrupaban los párrafos en arreglos al
     * serializar el editor. Se desenvuelven antes de validar: cada elemento
     * interno sigue pasando por exactamente las mismas reglas de texto o
     * adjunto, sin aceptar objetos arbitrarios. */
    const pendientes = [...cuerpo];

    while (pendientes.length) {
      const parte = pendientes.shift();
      if (Array.isArray(parte)) {
        if (normalizado.length + pendientes.length + parte.length > 50) {
          throw new ReglaViolada('Un anuncio admite como máximo 50 bloques');
        }
        pendientes.unshift(...parte);
        continue;
      }
      if (typeof parte === 'string') {
        const texto = parte.trim();
        if (texto)
          normalizado.push({ tipo: 'texto', texto: texto.slice(0, 5000) });
        continue;
      }
      if (!parte || typeof parte !== 'object') {
        throw new ReglaViolada(
          'El contenido del anuncio no tiene un formato válido',
        );
      }

      const datos = parte as Record<string, unknown>;
      const tipo = datos.tipo;
      /* Compatibilidad con avisos creados antes de que existieran adjuntos. */
      if (
        tipo === 'texto' ||
        (tipo === undefined && typeof datos.texto === 'string')
      ) {
        if (typeof datos.texto !== 'string') {
          throw new ReglaViolada('Un bloque de texto necesita contenido');
        }
        const texto = datos.texto.trim();
        if (texto)
          normalizado.push({ tipo: 'texto', texto: texto.slice(0, 5000) });
        continue;
      }

      if (
        (tipo === 'archivo' || tipo === 'imagen') &&
        typeof datos.archivoId === 'string'
      ) {
        ids.push(datos.archivoId);
        normalizado.push({ tipo, archivoId: datos.archivoId });
        continue;
      }

      throw new ReglaViolada('El tipo de bloque del anuncio no está permitido');
    }

    const archivos = await this.archivos.exigirPropios(ids, actor);
    const porId = new Map(archivos.map((archivo) => [archivo.id, archivo]));

    return normalizado.map((bloque) => {
      if (bloque.tipo === 'texto') return bloque;
      const archivoId = bloque.archivoId as string;
      const archivo = porId.get(archivoId);
      if (!archivo || archivo.ambito !== 'contenido') {
        throw new ReglaViolada(
          'El adjunto debe haberse subido para contenido del curso',
        );
      }
      if (bloque.tipo === 'imagen' && !archivo.mime.startsWith('image/')) {
        throw new ReglaViolada(
          'Un bloque de imagen necesita un archivo de imagen',
        );
      }
      return {
        ...bloque,
        nombre: archivo.nombreOriginal,
        peso: pesoLegible(Number(archivo.bytes)),
      };
    });
  }
}

function pesoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}
