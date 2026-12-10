import { Inject, Injectable } from '@nestjs/common';
import { EntityManager, IsNull, Not } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { Despachador } from '../../../shared/eventos/despachador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { CalendarioService } from '../../institucion/application/calendario.service';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import { Reloj } from '../../../shared/common/reloj';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Actividad,
  ActividadCriterio,
  Evaluacion,
  Opcion,
  Pregunta,
  PreguntaArchivo,
  type TipoActividad,
  type TipoPregunta,
} from '../infrastructure/entities/actividad.entity';
import {
  ArchivosService,
  type ArchivoResumen,
} from '../../archivos/application/archivos.service';
import { gruposDeTarea, validarGrupos } from './grupos-de-tarea';

/** Una pregunta del cuestionario, sin decir cuál es la respuesta correcta. */
export interface PreguntaAlumno {
  id: string;
  tipo: TipoPregunta;
  enunciado: string;
  ayuda: string | null;
  multiple: boolean;
  puntaje: number;
  opciones: { id: string; texto: string }[];
  /** Material del enunciado: imágenes o archivos para ver o descargar. */
  archivos: ArchivoResumen[];
}

/** El cuestionario que se le sirve al alumno para rendir. */
export interface CuestionarioAlumno {
  evaluacionId: string;
  actividadId: string;
  titulo: string;
  limiteSegundos: number | null;
  intentosMax: number;
  /** Intentos que este alumno ya abrió, enviados o no. */
  intentosUsados: number;
  /** Suma de los puntajes de las preguntas; es sobre cuánto se rinde. */
  puntajeTotal: number;
  preguntas: PreguntaAlumno[];
}

/** El mismo cuestionario visto por quien lo redacta, con la clave incluida. */
export interface CuestionarioDocente {
  evaluacionId: string;
  actividadId: string;
  limiteSegundos: number | null;
  intentosMax: number;
  mezclaPreguntas: boolean;
  muestraRespuestas: 'al_enviar' | 'al_cerrar' | 'nunca';
  preguntas: (Omit<PreguntaAlumno, 'opciones'> & {
    opciones: { id: string; texto: string; esCorrecta: boolean }[];
  })[];
}

/** Lo que manda el editor del docente al guardar un cuestionario. */
export interface DefinicionCuestionario {
  limiteSegundos?: number | null;
  intentosMax?: number;
  mezclaPreguntas?: boolean;
  muestraRespuestas?: 'al_enviar' | 'al_cerrar' | 'nunca';
  preguntas: {
    tipo: TipoPregunta;
    enunciado: string;
    ayuda?: string | null;
    multiple?: boolean;
    puntaje?: number;
    opciones?: { texto: string; esCorrecta: boolean }[];
    /** Material del enunciado, ya subido. */
    archivoIds?: string[];
  }[];
}

/**
 * Una actividad de una sección, con cómo va su entrega y su corrección.
 *
 * Es lo que pinta el tablero de administración: no basta con la actividad
 * —hace falta saber cuántos entregaron y cuántos llevan nota para repartirlas
 * en columnas por estado—.
 */
export interface ActividadDeTablero {
  actividadId: string;
  titulo: string;
  tipo: TipoActividad;
  consigna: unknown[];
  docente: string;
  publicadaEn: string | null;
  abreEn: string | null;
  cierraEn: string | null;
  entregas: number;
  calificadas: number;
  matriculados: number;
}

/** Una actividad en el panel del docente, con cómo va su corrección. */
export interface ActividadDeDocente {
  actividadId: string;
  asignacionId: string;
  titulo: string;
  tipo: TipoActividad;
  cursoNombre: string;
  aula: string;
  abreEn: string | null;
  cierraEn: string | null;
  publicada: boolean;
  entregas: number;
  /** Cuántas de esas entregas ya tienen nota. */
  calificadas: number;
  matriculados: number;
}

/**
 * La actividad sin su consigna: lo que el temario necesita para listarla.
 * La consigna se pide al abrirla, con `detalle`.
 */
export type ActividadResumen = Omit<Actividad, 'consigna' | 'puntajeMax'>;

/** Una actividad en el panel del alumno, con en qué punto está la suya. */
export interface ActividadDeAlumno {
  actividadId: string;
  asignacionId: string;
  titulo: string;
  tipo: TipoActividad;
  cursoNombre: string;
  abreEn: string | null;
  cierraEn: string | null;
  entregada: boolean;
  /** En qué punto está su entrega; nulo si todavía no hay ninguna. */
  estadoEntrega: string | null;
  /** La nota, si el docente ya corrigió. */
  nota: number | null;
  /** Solo aplica a evaluaciones. */
  intentosMax: number | null;
  /** Intentos que el alumno ya abrió para esta evaluación. */
  intentosUsados: number;
}

@Injectable()
export class ActividadesService {
  constructor(
    private readonly reloj: Reloj,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly despachador: Despachador,
    private readonly calendario: CalendarioService,
    private readonly alcance: AlcanceService,
    private readonly archivos: ArchivosService,
  ) {}

  /** Comprueba que la asignación es del docente antes de dejarle tocarla. */
  private async exigirDocenteDeLaAsignacion(
    asignacionId: string,
    docenteId: string | null,
  ): Promise<Asignacion> {
    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId, eliminadoEn: IsNull() } });

    if (!asignacion) throw new NoEncontrado('la asignación', asignacionId);
    if (docenteId && asignacion.docenteId !== docenteId) {
      throw new SinPermiso('No dictas ese curso en esa sección');
    }
    return asignacion;
  }

  /** Crea la actividad en borrador. No existe para el alumno hasta publicarla. */
  async crear(
    datos: {
      asignacionId: string;
      tipo: TipoActividad;
      titulo: string;
      unidadId?: string;
      consigna?: unknown[];
      puntajeMax?: number;
      abreEn?: string;
      cierraEn?: string;
      criterios?: { titulo: string; peso: number; criterioId?: string }[];
    },
    actor: Actor,
  ): Promise<Actividad> {
    const asignacion = await this.exigirDocenteDeLaAsignacion(
      datos.asignacionId,
      actor.docenteId,
    );

    const creada = await this.uow.ejecutar(async (gestor) => {
      /* El periodo sale de la fecha y no lo elige el docente: si lo eligiera,
         una tarea podría contar para un bimestre ya cerrado. */
      const periodo = await this.calendario.periodoEnFecha(
        asignacion.anioLectivoId,
        this.reloj.ahora(),
      );
      if (!periodo) {
        throw new ReglaViolada(
          'Hoy no cae dentro de ningún periodo del año lectivo',
        );
      }
      if (periodo.estaCerrado) {
        throw new ReglaViolada(`El ${periodo.nombre} ya está cerrado`);
      }

      const actividad = new Actividad();
      actividad.id = uuidv7();
      actividad.asignacionId = datos.asignacionId;
      actividad.periodoId = periodo.id;
      actividad.unidadId = datos.unidadId ?? null;
      actividad.tipo = datos.tipo;
      actividad.titulo = datos.titulo;
      actividad.consigna = datos.consigna ?? [];
      await this.validarEquipos(gestor, asignacion.aulaId, actividad.tipo, actividad.consigna);
      /* Una tarea no calificada no puede sumar puntos. El cero es válido solo
         para ese tipo; el resto conserva una escala estricta de 1 a 20. */
      const puntajeMax =
        datos.tipo === 'tarea_libre' ? 0 : (datos.puntajeMax ?? 20);
      if (
        puntajeMax < 0 ||
        puntajeMax > 20 ||
        (datos.tipo !== 'tarea_libre' && puntajeMax === 0)
      ) {
        throw new ReglaViolada('El puntaje máximo debe estar entre 1 y 20');
      }
      actividad.puntajeMax = String(puntajeMax);
      actividad.publicadaEn = null;
      actividad.abreEn = datos.abreEn ? new Date(datos.abreEn) : null;
      actividad.cierraEn = datos.cierraEn ? new Date(datos.cierraEn) : null;

      await gestor.getRepository(Actividad).save(actividad);

      if (datos.criterios?.length) {
        const suma = datos.criterios.reduce((t, c) => t + c.peso, 0);
        if (Math.abs(suma - 100) > 0.01) {
          throw new ReglaViolada(
            `Los pesos de la rúbrica deben sumar 100, y suman ${suma}`,
          );
        }

        const criterios = datos.criterios.map((c, i) => {
          const fila = new ActividadCriterio();
          fila.id = uuidv7();
          fila.actividadId = actividad.id;
          fila.criterioId = c.criterioId ?? null;
          fila.titulo = c.titulo;
          fila.descripcion = null;
          fila.peso = String(c.peso);
          fila.orden = i;
          return fila;
        });
        await gestor.getRepository(ActividadCriterio).save(criterios);
      }

      await this.publicador.publicar(
        evento(EVENTOS.ActividadCreada, 'actividad', actividad.id, {
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
          unidadId: actividad.unidadId,
        }),
      );

      return actividad;
    });

    void this.despachador.barrer();
    return creada;
  }

  /**
   * Cambia lo que se puede cambiar de una actividad ya creada.
   *
   * No toca el periodo: lo fija la fecha de creación y moverlo pasaría notas
   * de un bimestre a otro por editar un título. Tampoco toca lo entregado:
   * corregir el enunciado de una tarea no borra lo que los alumnos mandaron.
   *
   * Sí admite mover la ventana con la actividad publicada, que es el caso
   * corriente —«les doy dos días más»— y la razón de que esto exista.
   */
  async actualizar(
    actividadId: string,
    cambios: {
      titulo?: string;
      consigna?: unknown[];
      puntajeMax?: number;
      unidadId?: string | null;
      abreEn?: string | null;
      cierraEn?: string | null;
    },
    actor: Actor,
  ): Promise<Actividad> {
    const actividad = await this.exigirActividadPropia(actividadId, actor);

    const actualizada = await this.uow.ejecutar(async (gestor) => {
      if (cambios.titulo !== undefined) actividad.titulo = cambios.titulo;
      if (cambios.consigna !== undefined) actividad.consigna = cambios.consigna;
      const asignacion = await gestor.getRepository(Asignacion).findOne({ where: { id: actividad.asignacionId } });
      if (!asignacion) throw new NoEncontrado('la asignación', actividad.asignacionId);
      await this.validarEquipos(gestor, asignacion.aulaId, actividad.tipo, actividad.consigna);
      if (cambios.consigna !== undefined) {
        const entregadas: { total: string }[] = await gestor.query(
          `SELECT COUNT(*)::text AS total FROM entregas WHERE actividad_id = $1 AND entregado_en IS NOT NULL AND eliminado_en IS NULL`,
          [actividadId],
        );
        if (Number(entregadas[0]?.total ?? 0) > 0) {
          const antes = gruposDeTarea((await gestor.getRepository(Actividad).findOne({ where: { id: actividadId } }))?.consigna ?? []);
          const despues = gruposDeTarea(actividad.consigna);
          const miembros = (grupos: ReturnType<typeof gruposDeTarea>) =>
            JSON.stringify(grupos?.map((g) => [g.id, [...g.alumnoIds].sort()]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))) ?? null);
          if (miembros(antes) !== miembros(despues)) throw new ReglaViolada('No se pueden cambiar los integrantes de una tarea con entregas');
        }
      }
      if (actividad.tipo === 'tarea_libre') {
        actividad.puntajeMax = '0';
      } else if (cambios.puntajeMax !== undefined) {
        if (cambios.puntajeMax <= 0 || cambios.puntajeMax > 20) {
          throw new ReglaViolada('El puntaje máximo debe estar entre 1 y 20');
        }
        actividad.puntajeMax = cambios.puntajeMax.toFixed(2);
      }
      if (cambios.unidadId !== undefined) actividad.unidadId = cambios.unidadId;
      if (cambios.abreEn !== undefined) {
        actividad.abreEn = cambios.abreEn ? new Date(cambios.abreEn) : null;
      }
      if (cambios.cierraEn !== undefined) {
        actividad.cierraEn = cambios.cierraEn
          ? new Date(cambios.cierraEn)
          : null;
      }

      /* La base tiene el mismo control, pero fallar acá da un mensaje que se
         entiende en vez de un error de restricción. */
      if (
        actividad.abreEn &&
        actividad.cierraEn &&
        actividad.cierraEn <= actividad.abreEn
      ) {
        throw new ReglaViolada(
          'La fecha de cierre tiene que ser posterior a la de apertura',
        );
      }

      await gestor.getRepository(Actividad).save(actividad);

      await this.publicador.publicar(
        evento(EVENTOS.ActividadActualizada, 'actividad', actividad.id, {
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
        }),
      );

      return actividad;
    });

    void this.despachador.barrer();
    return actualizada;
  }

  /**
   * Publica la actividad.
   *
   * Aquí arranca el circuito que conecta los portales: el evento provoca la
   * bandeja de todos los matriculados de la sección y el aviso en vivo. El
   * caso de uso no llama a notificaciones ni toca Redis; solo deja el evento
   * en la misma transacción que la publicación.
   */
  async publicar(actividadId: string, actor: Actor): Promise<Actividad> {
    const publicada = await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Actividad);
      const actividad = await repo.findOne({ where: { id: actividadId } });
      if (!actividad) throw new NoEncontrado('la actividad', actividadId);
      if (actividad.estaPublicada)
        throw new Conflicto('Esta actividad ya estaba publicada');

      const asignacion = await this.exigirDocenteDeLaAsignacion(
        actividad.asignacionId,
        actor.docenteId,
      );
      await this.validarEquipos(gestor, asignacion.aulaId, actividad.tipo, actividad.consigna);

      actividad.publicadaEn = new Date();
      await repo.save(actividad);

      await this.publicador.publicar(
        evento(EVENTOS.ActividadPublicada, 'actividad', actividad.id, {
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
          aulaId: asignacion.aulaId,
          titulo: actividad.titulo,
          tipo: actividad.tipo,
          cierraEn: actividad.cierraEn?.toISOString() ?? null,
        }),
      );

      return actividad;
    });

    void this.despachador.barrer();
    return publicada;
  }

  async eliminar(actividadId: string, actor: Actor): Promise<void> {
    const actividad = await this.exigirActividadPropia(actividadId, actor);
    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Actividad).softDelete({ id: actividad.id });
      await this.publicador.publicar(
        evento(EVENTOS.ActividadEliminada, 'actividad', actividad.id, {
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
          unidadId: actividad.unidadId,
        }),
      );
    });
    void this.despachador.barrer();
  }

  /**
   * Devuelve la actividad a borrador.
   *
   * Deja de existir para el alumno, pero no se toca nada de lo que ya hizo:
   * sus entregas y notas siguen ahí y reaparecen al volver a publicarla.
   */
  async despublicar(actividadId: string, actor: Actor): Promise<Actividad> {
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);
    if (!actividad.estaPublicada)
      throw new Conflicto('Esta actividad ya estaba en borrador');

    await this.exigirDocenteDeLaAsignacion(
      actividad.asignacionId,
      actor.docenteId,
    );

    const despublicada = await this.uow.ejecutar(async (gestor) => {
      actividad.publicadaEn = null;
      await gestor.getRepository(Actividad).save(actividad);

      await this.publicador.publicar(
        evento(EVENTOS.ActividadDespublicada, 'actividad', actividad.id, {
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
        }),
      );

      return actividad;
    });

    void this.despachador.barrer();
    return despublicada;
  }

  /**
   * Las actividades de una asignación.
   *
   * El alumno y el apoderado ven solo lo publicado. El docente que la dicta
   * —y administración— ve también los borradores: sin ellos, una tarea
   * devuelta a borrador desaparecería de su pantalla sin forma de publicarla.
   */
  async deAsignacion(asignacionId: string, actor: Actor): Promise<Actividad[]> {
    const conBorradores = await this.veBorradores(asignacionId, actor);

    return this.uow.repositorio(Actividad).find({
      where: {
        asignacionId,
        eliminadoEn: IsNull(),
        ...(conBorradores ? {} : { publicadaEn: Not(IsNull()) }),
      },
      order: { cierraEn: 'ASC' },
    });
  }

  /**
   * El índice de actividades de una asignación, sin las consignas.
   *
   * Mismo criterio de visibilidad que `deAsignacion`. El temario del alumno
   * lo pide al entrar; cada consigna se lee con `detalle` al abrir su tarea.
   */
  async resumenDeAsignacion(
    asignacionId: string,
    actor: Actor,
  ): Promise<ActividadResumen[]> {
    await this.alcance.exigirAccesoAsignacion(actor, asignacionId);
    const conBorradores = await this.veBorradores(asignacionId, actor);

    return this.uow.repositorio(Actividad).find({
      /* Con objeto y no con lista de nombres: TypeORM 1 rechaza la lista. */
      select: {
        id: true,
        asignacionId: true,
        unidadId: true,
        periodoId: true,
        tipo: true,
        titulo: true,
        abreEn: true,
        cierraEn: true,
        publicadaEn: true,
      },
      where: {
        asignacionId,
        eliminadoEn: IsNull(),
        ...(conBorradores ? {} : { publicadaEn: Not(IsNull()) }),
      },
      order: { cierraEn: 'ASC' },
    });
  }

  /**
   * Una actividad completa, con su consigna.
   *
   * Lo ajeno o sin publicar responde «no existe»: el identificador viaja en la
   * dirección de la página, y no debe servir para averiguar qué hay en un
   * curso que no es del actor.
   */
  async detalle(actividadId: string, actor: Actor): Promise<Actividad> {
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);

    try {
      await this.alcance.exigirAccesoAsignacion(actor, actividad.asignacionId);
    } catch (error) {
      if (error instanceof SinPermiso) {
        throw new NoEncontrado('la actividad', actividadId);
      }
      throw error;
    }

    if (
      !actividad.estaPublicada &&
      !(await this.veBorradores(actividad.asignacionId, actor))
    ) {
      throw new NoEncontrado('la actividad', actividadId);
    }

    return actividad;
  }

  /**
   * Las actividades de una sección con sus conteos, para el tablero.
   *
   * Va en una consulta y no en una por actividad: el tablero pinta el curso
   * entero de una vez, y con una llamada por tarjeta una sección con veinte
   * actividades haría veinte viajes al abrirse.
   */
  async tableroDe(
    asignacionId: string,
    actor: Actor,
  ): Promise<ActividadDeTablero[]> {
    const conBorradores = await this.veBorradores(asignacionId, actor);

    const filas: {
      actividad_id: string;
      titulo: string;
      tipo: TipoActividad;
      consigna: unknown[];
      docente: string;
      publicada_en: Date | null;
      abre_en: Date | null;
      cierra_en: Date | null;
      entregas: string;
      calificadas: string;
      matriculados: string;
    }[] = await this.bd.consultar(
      `SELECT a.id AS actividad_id, a.titulo, a.tipo, a.consigna,
              (u.nombres || ' ' || u.apellidos) AS docente,
              a.publicada_en, a.abre_en, a.cierra_en,
              (SELECT COUNT(*) FROM entregas e
                WHERE e.actividad_id = a.id
                  AND e.estado <> 'pendiente'
                  AND e.eliminado_en IS NULL) AS entregas,
              (SELECT COUNT(*) FROM entregas e
                 JOIN calificaciones cal ON cal.entrega_id = e.id
                                        AND cal.eliminado_en IS NULL
                WHERE e.actividad_id = a.id
                  AND e.eliminado_en IS NULL) AS calificadas,
              (SELECT COUNT(*) FROM matriculas m
                WHERE m.aula_id = asg.aula_id
                  AND m.estado = 'activa'
                  AND m.eliminado_en IS NULL) AS matriculados
         FROM asignaciones asg
         JOIN docentes d  ON d.id = asg.docente_id
         JOIN usuarios u  ON u.id = d.usuario_id
         JOIN actividades a ON a.asignacion_id = asg.id
                           AND a.eliminado_en IS NULL
        WHERE asg.id = $1
          AND asg.eliminado_en IS NULL
          AND ($2 OR a.publicada_en IS NOT NULL)
        ORDER BY a.cierra_en NULLS LAST, a.creado_en DESC`,
      [asignacionId, conBorradores],
    );

    return filas.map((f) => ({
      actividadId: f.actividad_id,
      titulo: f.titulo,
      tipo: f.tipo,
      consigna: f.consigna,
      docente: f.docente,
      publicadaEn: f.publicada_en?.toISOString() ?? null,
      abreEn: f.abre_en?.toISOString() ?? null,
      cierraEn: f.cierra_en?.toISOString() ?? null,
      entregas: Number(f.entregas),
      calificadas: Number(f.calificadas),
      matriculados: Number(f.matriculados),
    }));
  }

  private async veBorradores(
    asignacionId: string,
    actor: Actor,
  ): Promise<boolean> {
    if (administra(actor, 'aulas', 'cursos')) return true;
    if (!actor.docenteId) return false;

    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId } });

    return asignacion?.docenteId === actor.docenteId;
  }

  /**
   * Lo pendiente de un alumno, en todos sus cursos.
   *
   * Es la consulta de la pantalla de inicio, así que va en una sola ida a la
   * base: por el aula del alumno se llega a sus asignaciones, y de ahí a las
   * actividades publicadas que todavía no ha entregado.
   */
  /**
   * Las actividades de todas las clases de un docente.
   *
   * Una consulta y no una por asignación: un docente de secundaria lleva seis
   * secciones, y el panel semanal haría seis viajes para pintar una lista.
   */
  async deDocente(docenteId: string): Promise<ActividadDeDocente[]> {
    const filas: {
      actividad_id: string;
      asignacion_id: string;
      titulo: string;
      tipo: TipoActividad;
      curso_nombre: string;
      aula: string;
      abre_en: Date | null;
      cierra_en: Date | null;
      publicada: boolean;
      entregas: string;
      calificadas: string;
      matriculados: string;
    }[] = await this.bd.consultar(
      `SELECT a.id AS actividad_id, a.asignacion_id, a.titulo, a.tipo,
              c.nombre AS curso_nombre,
              g.nombre || ' ' || au.letra AS aula,
              a.abre_en, a.cierra_en,
              (a.publicada_en IS NOT NULL) AS publicada,
              (SELECT COUNT(*) FROM entregas e
                WHERE e.actividad_id = a.id
                  AND e.estado <> 'pendiente'
                  AND e.eliminado_en IS NULL) AS entregas,
              (SELECT COUNT(*) FROM entregas e
                 JOIN calificaciones cal ON cal.entrega_id = e.id
                                        AND cal.eliminado_en IS NULL
                WHERE e.actividad_id = a.id
                  AND e.eliminado_en IS NULL) AS calificadas,
              (SELECT COUNT(*) FROM matriculas m
                WHERE m.aula_id = asg.aula_id
                  AND m.estado = 'activa'
                  AND m.eliminado_en IS NULL) AS matriculados
         FROM asignaciones asg
         JOIN cursos c  ON c.id = asg.curso_id
         JOIN aulas au  ON au.id = asg.aula_id
         JOIN grados g  ON g.id = au.grado_id
         JOIN actividades a ON a.asignacion_id = asg.id
                           AND a.eliminado_en IS NULL
        WHERE asg.docente_id = $1
          AND asg.eliminado_en IS NULL
        ORDER BY a.cierra_en NULLS LAST, a.creado_en DESC
        LIMIT 100`,
      [docenteId],
    );

    return filas.map((f) => ({
      actividadId: f.actividad_id,
      asignacionId: f.asignacion_id,
      titulo: f.titulo,
      tipo: f.tipo,
      cursoNombre: f.curso_nombre,
      aula: f.aula,
      abreEn: f.abre_en?.toISOString() ?? null,
      cierraEn: f.cierra_en?.toISOString() ?? null,
      publicada: f.publicada,
      entregas: Number(f.entregas),
      calificadas: Number(f.calificadas),
      matriculados: Number(f.matriculados),
    }));
  }

  async pendientesDe(alumnoId: string): Promise<ActividadDeAlumno[]> {
    const filas: {
      actividad_id: string;
      asignacion_id: string;
      titulo: string;
      tipo: TipoActividad;
      curso_nombre: string;
      abre_en: Date | null;
      cierra_en: Date | null;
      entregada: boolean;
      estado_entrega: string | null;
      nota: string | null;
      intentos_max: number | null;
      intentos_usados: string;
    }[] = await this.bd.consultar(
      `SELECT a.id AS actividad_id, a.asignacion_id, a.titulo, a.tipo,
              c.nombre AS curso_nombre, a.abre_en, a.cierra_en,
              (e.id IS NOT NULL AND e.estado <> 'pendiente') AS entregada,
              e.estado     AS estado_entrega,
              cal.nota::text AS nota,
              ev.intentos_max,
              COALESCE(intn.intentos_usados, 0)::text AS intentos_usados
         FROM matriculas m
         JOIN asignaciones asg ON asg.aula_id = m.aula_id AND asg.eliminado_en IS NULL
         JOIN cursos c         ON c.id = asg.curso_id
         JOIN actividades a    ON a.asignacion_id = asg.id
                              AND a.publicada_en IS NOT NULL
                              AND a.eliminado_en IS NULL
         LEFT JOIN entregas e  ON e.actividad_id = a.id
                              AND e.alumno_id = m.alumno_id
                              AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                     AND cal.eliminado_en IS NULL
         LEFT JOIN evaluaciones ev ON ev.actividad_id = a.id
                                  AND ev.eliminado_en IS NULL
         LEFT JOIN LATERAL (
              SELECT COUNT(*) AS intentos_usados
                FROM intentos_evaluacion ie
               WHERE ie.evaluacion_id = ev.id
                 AND ie.alumno_id = m.alumno_id
         ) intn ON TRUE
        WHERE m.alumno_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
        ORDER BY a.cierra_en NULLS LAST, a.creado_en DESC
        LIMIT 100`,
      [alumnoId],
    );

    return filas.map((f) => ({
      actividadId: f.actividad_id,
      asignacionId: f.asignacion_id,
      titulo: f.titulo,
      tipo: f.tipo,
      cursoNombre: f.curso_nombre,
      abreEn: f.abre_en?.toISOString() ?? null,
      cierraEn: f.cierra_en?.toISOString() ?? null,
      entregada: f.entregada,
      estadoEntrega: f.estado_entrega,
      nota: f.nota === null ? null : Number(f.nota),
      intentosMax: f.intentos_max,
      intentosUsados: Number(f.intentos_usados),
    }));
  }

  /** Alumnos activos de la sección, para formar los equipos en ambos editores. */
  async alumnosParaGrupos(asignacionId: string, actor: Actor): Promise<{
    alumnoId: string; nombres: string; apellidos: string; codigo: string;
  }[]> {
    await this.exigirDocenteDeLaAsignacion(asignacionId, actor.docenteId);
    return this.bd.consultar(
      `SELECT al.id AS "alumnoId", u.nombres, u.apellidos, al.codigo
         FROM asignaciones asg
         JOIN matriculas m ON m.aula_id = asg.aula_id AND m.estado = 'activa' AND m.eliminado_en IS NULL
         JOIN alumnos al ON al.id = m.alumno_id
         JOIN usuarios u ON u.id = al.usuario_id
        WHERE asg.id = $1 AND asg.eliminado_en IS NULL
        ORDER BY u.apellidos, u.nombres`,
      [asignacionId],
    );
  }

  private async validarEquipos(gestor: EntityManager, aulaId: string, tipo: TipoActividad, consigna: unknown[]): Promise<void> {
    const grupos = gruposDeTarea(consigna);
    if (!grupos && consigna.some((parte) => {
      if (!parte || typeof parte !== 'object' || Array.isArray(parte)) return false;
      const configuracion = (parte as Record<string, unknown>).configuracion;
      return !!configuracion && typeof configuracion === 'object' && !Array.isArray(configuracion) &&
        (configuracion as Record<string, unknown>).grupal === true;
    })) throw new ReglaViolada('Define los grupos de la tarea');
    if (!grupos) return;
    if (tipo !== 'tarea_calificada' && tipo !== 'tarea_libre') throw new ReglaViolada('Solo las tareas admiten entrega en grupo');
    const filas: { alumno_id: string }[] = await gestor.query(
      `SELECT alumno_id FROM matriculas WHERE aula_id = $1 AND estado = 'activa' AND eliminado_en IS NULL`,
      [aulaId],
    );
    validarGrupos(grupos, filas.map((f) => f.alumno_id));
  }

  // ── Evaluaciones: el cuestionario ─────────────────────────

  /**
   * La evaluación de una actividad, o un error si esa actividad no lo es.
   *
   * Se resuelve por la actividad y no por el identificador de la evaluación
   * porque es la actividad lo que el portal conoce: el alumno abre «Examen de
   * la unidad 2», no una fila de `evaluaciones`.
   */
  private async evaluacionDeActividad(actividadId: string): Promise<{
    actividad: Actividad;
    evaluacion: Evaluacion;
  }> {
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);
    if (actividad.tipo !== 'evaluacion') {
      throw new ReglaViolada('Esa actividad no es una evaluación');
    }

    const evaluacion = await this.uow
      .repositorio(Evaluacion)
      .findOne({ where: { actividadId, eliminadoEn: IsNull() } });
    if (!evaluacion) {
      throw new NoEncontrado('el cuestionario de la evaluación', actividadId);
    }

    return { actividad, evaluacion };
  }

  /** Las preguntas de una evaluación con sus opciones, ya ordenadas. */
  private async preguntasDe(evaluacionId: string): Promise<{
    preguntas: Pregunta[];
    opciones: Opcion[];
  }> {
    const preguntas = await this.uow.repositorio(Pregunta).find({
      where: { evaluacionId, eliminadoEn: IsNull() },
      order: { orden: 'ASC' },
    });

    const opciones = preguntas.length
      ? await this.uow.repositorio(Opcion).find({
          where: preguntas.map((p) => ({
            preguntaId: p.id,
            eliminadoEn: IsNull(),
          })),
          order: { orden: 'ASC' },
        })
      : [];

    return { preguntas, opciones };
  }

  /**
   * El material del enunciado de cada pregunta, en su orden, con la ficha de
   * cada archivo resuelta de una vez.
   */
  private async archivosDePreguntas(
    preguntaIds: readonly string[],
  ): Promise<Map<string, ArchivoResumen[]>> {
    const porPregunta = new Map<string, ArchivoResumen[]>();
    if (preguntaIds.length === 0) return porPregunta;

    const enlaces = await this.uow.repositorio(PreguntaArchivo).find({
      where: preguntaIds.map((preguntaId) => ({
        preguntaId,
        eliminadoEn: IsNull(),
      })),
      order: { orden: 'ASC' },
    });
    const fichas = await this.archivos.resumenDe(
      enlaces.map((e) => e.archivoId),
    );
    const porId = new Map(fichas.map((f) => [f.id, f]));

    for (const enlace of enlaces) {
      const ficha = porId.get(enlace.archivoId);
      if (!ficha) continue;
      porPregunta.set(enlace.preguntaId, [
        ...(porPregunta.get(enlace.preguntaId) ?? []),
        ficha,
      ]);
    }
    return porPregunta;
  }

  /**
   * El cuestionario tal como lo ve el alumno.
   *
   * Se arma sin `esCorrecta`: enviarlo y ocultarlo en el portal sería regalar
   * las respuestas a quien abra las herramientas del navegador.
   *
   * Exige que la actividad esté publicada y dentro de su ventana: si la
   * disponibilidad solo se comprobara al enviar, el alumno podría leer las
   * preguntas de un examen que todavía no abrió.
   */
  async cuestionarioDe(
    actividadId: string,
    actor: Actor,
  ): Promise<CuestionarioAlumno> {
    const { actividad, evaluacion } =
      await this.evaluacionDeActividad(actividadId);

    if (!actividad.admiteEntrega(this.reloj.ahora())) {
      throw new ReglaViolada(
        actividad.estaPublicada
          ? 'Esta evaluación ya cerró'
          : 'Esta evaluación todavía no está disponible',
      );
    }

    const { preguntas, opciones } = await this.preguntasDe(evaluacion.id);
    const material = await this.archivosDePreguntas(preguntas.map((p) => p.id));
    const intentosUsados = actor.alumnoId
      ? Number(
          (
            await this.bd.uno<{ total: string }>(
              `SELECT COUNT(*)::text AS total
                 FROM intentos_evaluacion
                WHERE evaluacion_id = $1 AND alumno_id = $2`,
              [evaluacion.id, actor.alumnoId],
            )
          )?.total ?? 0,
        )
      : 0;

    return {
      evaluacionId: evaluacion.id,
      actividadId: actividad.id,
      titulo: actividad.titulo,
      limiteSegundos: evaluacion.limiteSegundos,
      intentosMax: evaluacion.intentosMax,
      intentosUsados,
      puntajeTotal: preguntas.reduce((t, p) => t + Number(p.puntaje), 0),
      preguntas: preguntas.map((p) => ({
        id: p.id,
        tipo: p.tipo,
        enunciado: p.enunciado,
        ayuda: p.ayuda,
        multiple: p.multiple,
        puntaje: Number(p.puntaje),
        opciones: opciones
          .filter((o) => o.preguntaId === p.id)
          .map((o) => ({ id: o.id, texto: o.texto })),
        archivos: material.get(p.id) ?? [],
      })),
    };
  }

  /**
   * El cuestionario tal como lo ve quien lo redactó, con las respuestas
   * correctas marcadas. Solo para el docente de la asignación.
   *
   * Devuelve `null` —y no un error— cuando la actividad todavía no tiene
   * preguntas: es el estado normal de una evaluación recién creada, y el
   * editor lo distingue de «la actividad no existe».
   */
  async cuestionarioDocente(
    actividadId: string,
    actor: Actor,
  ): Promise<CuestionarioDocente | null> {
    const actividad = await this.exigirActividadPropia(actividadId, actor);
    if (actividad.tipo !== 'evaluacion') {
      throw new ReglaViolada('Esa actividad no es una evaluación');
    }

    const evaluacion = await this.uow
      .repositorio(Evaluacion)
      .findOne({ where: { actividadId, eliminadoEn: IsNull() } });
    if (!evaluacion) return null;

    const { preguntas, opciones } = await this.preguntasDe(evaluacion.id);
    const material = await this.archivosDePreguntas(preguntas.map((p) => p.id));

    return {
      evaluacionId: evaluacion.id,
      actividadId,
      limiteSegundos: evaluacion.limiteSegundos,
      intentosMax: evaluacion.intentosMax,
      mezclaPreguntas: evaluacion.mezclaPreguntas,
      muestraRespuestas: evaluacion.muestraRespuestas,
      preguntas: preguntas.map((p) => ({
        id: p.id,
        tipo: p.tipo,
        enunciado: p.enunciado,
        ayuda: p.ayuda,
        multiple: p.multiple,
        puntaje: Number(p.puntaje),
        opciones: opciones
          .filter((o) => o.preguntaId === p.id)
          .map((o) => ({
            id: o.id,
            texto: o.texto,
            esCorrecta: o.esCorrecta,
          })),
        archivos: material.get(p.id) ?? [],
      })),
    };
  }

  /**
   * Guarda el cuestionario entero: ajustes, preguntas y opciones.
   *
   * Se reescribe completo en vez de calcular qué cambió. Con un examen de
   * veinte preguntas la diferencia no se nota, y evita el enredo de seguir qué
   * se editó, qué se movió y qué se borró —que es donde aparecen las preguntas
   * duplicadas—. Lo ya rendido no se pierde: los intentos apuntan a las
   * preguntas por identificador y las viejas quedan marcadas como eliminadas,
   * así una corrección posterior sigue sabiendo qué se preguntó.
   */
  async definirCuestionario(
    actividadId: string,
    datos: DefinicionCuestionario,
    actor: Actor,
  ): Promise<{ evaluacionId: string; preguntas: number }> {
    const actividad = await this.exigirActividadPropia(actividadId, actor);
    if (actividad.tipo !== 'evaluacion') {
      throw new ReglaViolada('Esa actividad no es una evaluación');
    }
    if (datos.preguntas.length === 0) {
      throw new ReglaViolada('Una evaluación necesita al menos una pregunta');
    }

    /* Una pregunta de alternativas sin ninguna correcta no se puede corregir:
       el alumno la respondería y siempre valdría cero sin poder evitarlo. */
    for (const [i, pregunta] of datos.preguntas.entries()) {
      if (pregunta.tipo !== 'opcion') continue;
      if (!pregunta.opciones?.some((o) => o.esCorrecta)) {
        throw new ReglaViolada(
          `La pregunta ${i + 1} es de alternativas y no tiene ninguna respuesta correcta marcada`,
        );
      }
    }

    /*
     * El material nuevo tiene que ser de quien guarda: sin esto, cualquiera
     * podría colgar de su examen el archivo de otro y el guardián le abriría
     * la puerta a los alumnos. El que ya estaba en este cuestionario pasa
     * igual —volver a guardar reenvía todo, y puede haberlo subido otro
     * docente o administración—.
     */
    const pedidos = [
      ...new Set(datos.preguntas.flatMap((p) => p.archivoIds ?? [])),
    ];
    if (pedidos.length) {
      const yaEnlazados = new Set(
        (
          await this.bd.consultar<{ archivo_id: string }>(
            `SELECT DISTINCT pa.archivo_id
               FROM pregunta_archivos pa
               JOIN preguntas p    ON p.id = pa.pregunta_id
               JOIN evaluaciones e ON e.id = p.evaluacion_id
              WHERE e.actividad_id = $1`,
            [actividadId],
          )
        ).map((f) => f.archivo_id),
      );
      const nuevos = pedidos.filter((id) => !yaEnlazados.has(id));
      if (nuevos.length) await this.archivos.exigirPropios(nuevos, actor);
    }

    const resultado = await this.uow.ejecutar(async (gestor) => {
      const repoEvaluacion = gestor.getRepository(Evaluacion);
      const ahora = this.reloj.ahora();

      let evaluacion = await repoEvaluacion.findOne({
        where: { actividadId, eliminadoEn: IsNull() },
      });

      evaluacion ??= new Evaluacion();
      evaluacion.id ??= uuidv7();
      evaluacion.actividadId = actividadId;
      evaluacion.limiteSegundos = datos.limiteSegundos ?? null;
      evaluacion.intentosMax = datos.intentosMax ?? 1;
      evaluacion.mezclaPreguntas = datos.mezclaPreguntas ?? false;
      evaluacion.muestraRespuestas = datos.muestraRespuestas ?? 'al_cerrar';
      await repoEvaluacion.save(evaluacion);

      /*
       * Las preguntas anteriores se marcan como eliminadas en lugar de
       * borrarse: las respuestas ya rendidas apuntan a ellas, y borrarlas
       * dejaría intentos que no se pueden leer.
       *
       * Al retirarlas se las manda por debajo de cero porque hay un único por
       * (evaluación, orden) que no distingue lo eliminado: sin liberar los
       * números, la primera pregunta nueva chocaría con la vieja que ocupaba
       * ese puesto. Y se cuentan desde el mínimo que ya haya —no desde −1—,
       * porque si no el segundo guardado chocaría con lo retirado en el
       * primero.
       */
      const repoPregunta = gestor.getRepository(Pregunta);
      const previas = await repoPregunta.find({
        where: { evaluacionId: evaluacion.id, eliminadoEn: IsNull() },
      });

      if (previas.length) {
        const filasMinimo: { minimo: number }[] = await gestor.query(
          `SELECT COALESCE(MIN(orden), 0) AS minimo
             FROM preguntas WHERE evaluacion_id = $1`,
          [evaluacion.id],
        );
        const [{ minimo }] = filasMinimo;

        for (const [i, previa] of previas.entries()) {
          previa.eliminadoEn = ahora;
          previa.orden = Number(minimo) - 1 - i;
        }
        await repoPregunta.save(previas);
      }

      const repoOpcion = gestor.getRepository(Opcion);
      const repoMaterial = gestor.getRepository(PreguntaArchivo);

      for (const [i, entrada] of datos.preguntas.entries()) {
        const pregunta = new Pregunta();
        pregunta.id = uuidv7();
        pregunta.evaluacionId = evaluacion.id;
        pregunta.orden = i;
        pregunta.tipo = entrada.tipo;
        pregunta.enunciado = entrada.enunciado;
        pregunta.ayuda = entrada.ayuda ?? null;
        pregunta.multiple = entrada.multiple ?? false;
        pregunta.puntaje = String(entrada.puntaje ?? 1);
        await repoPregunta.save(pregunta);

        /* La pregunta es nueva en cada guardado, así que su material se
           vuelve a enlazar entero; el de la versión anterior queda colgado de
           la pregunta retirada, como lo que el alumno ya respondió. */
        const material = [...new Set(entrada.archivoIds ?? [])];
        if (material.length) {
          await repoMaterial.save(
            material.map((archivoId, k) => {
              const enlace = new PreguntaArchivo();
              enlace.id = uuidv7();
              enlace.preguntaId = pregunta.id;
              enlace.archivoId = archivoId;
              enlace.orden = k;
              return enlace;
            }),
          );
        }

        if (entrada.tipo !== 'opcion') continue;

        const opciones = (entrada.opciones ?? []).map((o, k) => {
          const fila = new Opcion();
          fila.id = uuidv7();
          fila.preguntaId = pregunta.id;
          fila.texto = o.texto;
          fila.esCorrecta = o.esCorrecta;
          fila.orden = k;
          return fila;
        });
        if (opciones.length) await repoOpcion.save(opciones);
      }

      await this.publicador.publicar(
        evento(EVENTOS.CuestionarioGuardado, 'actividad', actividadId, {
          actividadId,
          asignacionId: actividad.asignacionId,
        }),
      );

      return {
        evaluacionId: evaluacion.id,
        preguntas: datos.preguntas.length,
      };
    });

    void this.despachador.barrer();
    return resultado;
  }

  /**
   * La actividad, comprobando que quien la pide la dicta.
   *
   * Administración pasa sin la comprobación de docente: necesita poder mirar
   * cualquier curso, y el permiso ya se verificó en el controlador.
   */
  private async exigirActividadPropia(
    actividadId: string,
    actor: Actor,
  ): Promise<Actividad> {
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);

    if (!administra(actor, 'aulas', 'cursos')) {
      await this.exigirDocenteDeLaAsignacion(
        actividad.asignacionId,
        actor.docenteId,
      );
    }
    return actividad;
  }
}
