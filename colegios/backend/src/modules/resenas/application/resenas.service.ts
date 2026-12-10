import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  SALA,
  TiempoRealService,
} from '../../../shared/tiempo-real/tiempo-real.service';

/* ────────────────────────────────────────────────────────────
   Reseñas de los alumnos a sus docentes.

   Al cierre del año cada alumno califica a los docentes de sus
   cursos en siete aspectos, del 1 al 10, y deja lo que quiera
   decir con sus palabras. Administración ve cada docente con su
   porcentaje de satisfacción y las reseñas, sin nombres.

   La satisfacción es el promedio de todas las notas llevado a
   porcentaje: un docente con 8,5 de promedio tiene 85 %.
   ──────────────────────────────────────────────────────────── */

export const CRITERIOS = [
  'dominio',
  'claridad',
  'metodologia',
  'trato',
  'organizacion',
  'evaluacion',
  'general',
] as const;
export type Criterio = (typeof CRITERIOS)[number];
export type Puntajes = Record<Criterio, number>;

export type ModoEncuesta = 'auto' | 'abierta' | 'cerrada';

/** Días antes del cierre del último periodo en que abre la encuesta. */
const ABRE_ANTES = 14;
/** Días después del cierre en que todavía se puede responder. */
const CIERRA_DESPUES = 30;

export interface EstadoEncuesta {
  modo: ModoEncuesta;
  abierta: boolean;
  /** Ventana automática: del cierre del último periodo. Nula sin periodos. */
  abreEn: string | null;
  cierraEn: string | null;
  /** Nombre del último periodo, «Bimestre 4». */
  periodo: string | null;
  /** Para un alumno: cuántos de sus docentes le faltan reseñar. */
  pendientes: number | null;
}

export interface DocenteParaResenar {
  asignacionId: string;
  curso: string;
  area: string | null;
  docenteId: string;
  docente: string;
  avatarUrl: string | null;
  enviada: boolean;
  resena:
    | (Puntajes & {
        fortalezas: string | null;
        mejoras: string | null;
        comentario: string | null;
        actualizadaEn: string;
      })
    | null;
}

export interface ResumenDocente {
  docenteId: string;
  docente: string;
  especialidad: string | null;
  avatarUrl: string | null;
  cursos: string[];
  resenas: number;
  /** Alumnos que podían reseñarlo: los de las aulas donde dicta. */
  alumnos: number;
  /** 0 a 100; nula sin reseñas. */
  satisfaccion: number | null;
  promedios: Record<Criterio, number | null>;
}

export interface ResenaAnonima {
  id: string;
  curso: string;
  aula: string;
  fecha: string;
  puntajes: Puntajes;
  promedio: number;
  fortalezas: string | null;
  mejoras: string | null;
  comentario: string | null;
}

const texto = (valor: string | null | undefined): string | null => {
  const limpio = valor?.trim();
  return limpio ? limpio.slice(0, 2000) : null;
};

@Injectable()
export class ResenasService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly tiempoReal: TiempoRealService,
  ) {}

  // ── La encuesta ───────────────────────────────────────────

  private async anioActivo(institucionId: string) {
    const anio = await this.bd.uno<{ id: string }>(
      `SELECT id FROM anios_lectivos
        WHERE institucion_id = $1 AND estado = 'activo' AND eliminado_en IS NULL
        ORDER BY anio DESC LIMIT 1`,
      [institucionId],
    );
    if (!anio) throw new NoEncontrado('el año lectivo activo', institucionId);
    return anio.id;
  }

  async estado(actor: Actor): Promise<EstadoEncuesta> {
    const anioId = await this.anioActivo(actor.institucionId);
    const [inst] = await this.bd.consultar<{ modo: ModoEncuesta }>(
      `SELECT encuesta_docentes AS modo FROM instituciones WHERE id = $1`,
      [actor.institucionId],
    );
    const modo = inst?.modo ?? 'auto';

    const ultimo = await this.bd.uno<{
      nombre: string;
      abre: string;
      cierra: string;
      abierta: boolean;
    }>(
      `SELECT nombre,
              (termina_en - $2::int)::text AS abre,
              (termina_en + $3::int)::text AS cierra,
              current_date BETWEEN termina_en - $2::int AND termina_en + $3::int AS abierta
         FROM periodos
        WHERE anio_lectivo_id = $1 AND eliminado_en IS NULL
        ORDER BY numero DESC LIMIT 1`,
      [anioId, ABRE_ANTES, CIERRA_DESPUES],
    );

    const abierta =
      modo === 'abierta'
        ? true
        : modo === 'cerrada'
          ? false
          : !!ultimo?.abierta;

    let pendientes: number | null = null;
    if (actor.alumnoId) {
      const docentes = await this.docentesDelAlumno(actor);
      pendientes = docentes.filter((d) => !d.enviada).length;
    }

    return {
      modo,
      abierta,
      abreEn: ultimo?.abre ?? null,
      cierraEn: ultimo?.cierra ?? null,
      periodo: ultimo?.nombre ?? null,
      pendientes,
    };
  }

  async cambiarModo(actor: Actor, modo: ModoEncuesta): Promise<EstadoEncuesta> {
    await this.bd.consultar(
      `UPDATE instituciones SET encuesta_docentes = $2, actualizado_en = now()
        WHERE id = $1`,
      [actor.institucionId, modo],
    );
    /* Los portales de los alumnos muestran u ocultan la opción al instante. */
    this.tiempoReal.emitir(
      SALA.institucion(actor.institucionId),
      'sincronizacion:cambio',
      { tipo: 'resenas.encuesta_cambiada', actorId: actor.usuarioId },
    );
    return this.estado(actor);
  }

  // ── El alumno ─────────────────────────────────────────────

  /** Los docentes de los cursos del aula del alumno, con su reseña si ya la dejó. */
  async docentesDelAlumno(actor: Actor): Promise<DocenteParaResenar[]> {
    if (!actor.alumnoId) {
      throw new SinPermiso('Solo los alumnos reseñan a sus docentes');
    }
    const filas = await this.bd.consultar<{
      asignacion_id: string;
      curso: string;
      area: string | null;
      docente_id: string;
      docente: string;
      avatar_url: string | null;
      resena:
        | (Puntajes & {
            fortalezas: string | null;
            mejoras: string | null;
            comentario: string | null;
            actualizadaEn: string;
          })
        | null;
    }>(
      `SELECT asg.id AS asignacion_id, c.nombre AS curso, ar.nombre AS area,
              d.id AS docente_id, u.nombres || ' ' || u.apellidos AS docente,
              u.avatar_url,
              (SELECT json_build_object(
                        'dominio', r.dominio, 'claridad', r.claridad,
                        'metodologia', r.metodologia, 'trato', r.trato,
                        'organizacion', r.organizacion, 'evaluacion', r.evaluacion,
                        'general', r.general, 'fortalezas', r.fortalezas,
                        'mejoras', r.mejoras, 'comentario', r.comentario,
                        'actualizadaEn', r.actualizado_en)
                 FROM resenas_docentes r
                WHERE r.asignacion_id = asg.id AND r.alumno_id = m.alumno_id
                  AND r.eliminado_en IS NULL) AS resena
         FROM matriculas m
         JOIN asignaciones asg ON asg.aula_id = m.aula_id AND asg.eliminado_en IS NULL
         JOIN cursos c ON c.id = asg.curso_id
         LEFT JOIN areas ar ON ar.id = c.area_id
         JOIN docentes d ON d.id = asg.docente_id
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE m.alumno_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
        ORDER BY c.nombre`,
      [actor.alumnoId],
    );
    return filas.map((f) => ({
      asignacionId: f.asignacion_id,
      curso: f.curso,
      area: f.area,
      docenteId: f.docente_id,
      docente: f.docente,
      avatarUrl: f.avatar_url,
      enviada: f.resena !== null,
      resena: f.resena,
    }));
  }

  /**
   * Guarda la reseña del alumno a un curso. Mientras la encuesta siga
   * abierta puede corregirla: la segunda vez reemplaza a la primera.
   */
  async guardar(
    actor: Actor,
    datos: Puntajes & {
      asignacionId: string;
      fortalezas?: string;
      mejoras?: string;
      comentario?: string;
    },
  ): Promise<void> {
    if (!actor.alumnoId) {
      throw new SinPermiso('Solo los alumnos reseñan a sus docentes');
    }
    const { abierta } = await this.estado(actor);
    if (!abierta) {
      throw new ReglaViolada('La encuesta a los docentes no está abierta');
    }

    /* El curso tiene que ser del aula del alumno: no se reseña a quien no
       le enseñó. */
    const asignacion = await this.bd.uno<{
      docente_id: string;
      anio_lectivo_id: string;
    }>(
      `SELECT asg.docente_id, asg.anio_lectivo_id
         FROM asignaciones asg
         JOIN matriculas m ON m.aula_id = asg.aula_id
                          AND m.alumno_id = $2
                          AND m.estado = 'activa'
                          AND m.eliminado_en IS NULL
        WHERE asg.id = $1 AND asg.eliminado_en IS NULL`,
      [datos.asignacionId, actor.alumnoId],
    );
    if (!asignacion) {
      throw new SinPermiso('Ese curso no es de tu aula');
    }

    for (const criterio of CRITERIOS) {
      const valor = datos[criterio];
      if (!Number.isInteger(valor) || valor < 1 || valor > 10) {
        throw new ReglaViolada('Cada aspecto se califica del 1 al 10');
      }
    }

    await this.bd.consultar(
      `INSERT INTO resenas_docentes
         (id, anio_lectivo_id, asignacion_id, docente_id, alumno_id,
          dominio, claridad, metodologia, trato, organizacion, evaluacion, general,
          fortalezas, mejoras, comentario, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       ON CONFLICT ON CONSTRAINT uq_resena_por_alumno DO UPDATE
         SET dominio = EXCLUDED.dominio, claridad = EXCLUDED.claridad,
             metodologia = EXCLUDED.metodologia, trato = EXCLUDED.trato,
             organizacion = EXCLUDED.organizacion, evaluacion = EXCLUDED.evaluacion,
             general = EXCLUDED.general, fortalezas = EXCLUDED.fortalezas,
             mejoras = EXCLUDED.mejoras, comentario = EXCLUDED.comentario,
             docente_id = EXCLUDED.docente_id, eliminado_en = NULL,
             actualizado_en = now()`,
      [
        uuidv7(),
        asignacion.anio_lectivo_id,
        datos.asignacionId,
        asignacion.docente_id,
        actor.alumnoId,
        ...CRITERIOS.map((c) => datos[c]),
        texto(datos.fortalezas),
        texto(datos.mejoras),
        texto(datos.comentario),
        actor.usuarioId,
      ],
    );

    /* El panel de Reseñas vuelve a pedir sus cifras. */
    this.tiempoReal.emitir(
      SALA.administracion(actor.institucionId),
      'sincronizacion:cambio',
      {
        tipo: 'resenas.resena_guardada',
        actorId: actor.usuarioId,
      },
    );
  }

  // ── Administración ────────────────────────────────────────

  /** Cada docente con su satisfacción, sus promedios y cuántos lo reseñaron. */
  async resumenPorDocente(actor: Actor): Promise<ResumenDocente[]> {
    const anioId = await this.anioActivo(actor.institucionId);
    const promedios = CRITERIOS.map(
      (c) => `'${c}', ROUND(AVG(r.${c}) FILTER (WHERE r.id IS NOT NULL), 2)`,
    ).join(', ');
    const filas = await this.bd.consultar<{
      docente_id: string;
      docente: string;
      especialidad: string | null;
      avatar_url: string | null;
      cursos: string[] | null;
      resenas: number;
      alumnos: number;
      satisfaccion: string | null;
      promedios: Record<Criterio, string | null>;
    }>(
      `SELECT d.id AS docente_id, u.nombres || ' ' || u.apellidos AS docente,
              d.especialidad, u.avatar_url,
              (SELECT array_agg(DISTINCT c.nombre ORDER BY c.nombre)
                 FROM asignaciones a2 JOIN cursos c ON c.id = a2.curso_id
                WHERE a2.docente_id = d.id AND a2.anio_lectivo_id = $1
                  AND a2.eliminado_en IS NULL) AS cursos,
              COUNT(r.id)::int AS resenas,
              (SELECT COUNT(DISTINCT m.alumno_id)::int
                 FROM asignaciones a3
                 JOIN matriculas m ON m.aula_id = a3.aula_id AND m.estado = 'activa'
                                  AND m.eliminado_en IS NULL
                WHERE a3.docente_id = d.id AND a3.anio_lectivo_id = $1
                  AND a3.eliminado_en IS NULL) AS alumnos,
              ROUND(AVG((r.dominio + r.claridad + r.metodologia + r.trato
                         + r.organizacion + r.evaluacion + r.general) / 7.0) * 10, 1)
                AS satisfaccion,
              json_build_object(${promedios}) AS promedios
         FROM docentes d
         JOIN usuarios u ON u.id = d.usuario_id AND u.eliminado_en IS NULL
         LEFT JOIN resenas_docentes r ON r.docente_id = d.id
                                     AND r.anio_lectivo_id = $1
                                     AND r.eliminado_en IS NULL
        WHERE d.eliminado_en IS NULL
          AND (EXISTS (SELECT 1 FROM asignaciones a4
                        WHERE a4.docente_id = d.id AND a4.anio_lectivo_id = $1
                          AND a4.eliminado_en IS NULL)
               OR r.id IS NOT NULL)
        GROUP BY d.id, u.nombres, u.apellidos, d.especialidad, u.avatar_url
        ORDER BY satisfaccion DESC NULLS LAST, docente`,
      [anioId],
    );
    return filas.map((f) => ({
      docenteId: f.docente_id,
      docente: f.docente,
      especialidad: f.especialidad,
      avatarUrl: f.avatar_url,
      cursos: f.cursos ?? [],
      resenas: f.resenas,
      alumnos: f.alumnos,
      satisfaccion: f.satisfaccion === null ? null : Number(f.satisfaccion),
      promedios: Object.fromEntries(
        CRITERIOS.map((c) => [
          c,
          f.promedios?.[c] === null || f.promedios?.[c] === undefined
            ? null
            : Number(f.promedios[c]),
        ]),
      ) as Record<Criterio, number | null>,
    }));
  }

  /** Las reseñas de un docente, sin nombres: el curso, el aula y lo que dijeron. */
  async resenasDe(actor: Actor, docenteId: string): Promise<ResenaAnonima[]> {
    const anioId = await this.anioActivo(actor.institucionId);
    const filas = await this.bd.consultar<
      Puntajes & {
        id: string;
        curso: string;
        aula: string;
        fecha: Date;
        fortalezas: string | null;
        mejoras: string | null;
        comentario: string | null;
      }
    >(
      `SELECT r.id, c.nombre AS curso, g.nombre || ' ' || au.letra AS aula,
              r.actualizado_en AS fecha,
              ${CRITERIOS.map((c) => `r.${c}`).join(', ')},
              r.fortalezas, r.mejoras, r.comentario
         FROM resenas_docentes r
         JOIN asignaciones asg ON asg.id = r.asignacion_id
         JOIN cursos c ON c.id = asg.curso_id
         JOIN aulas au ON au.id = asg.aula_id
         JOIN grados g ON g.id = au.grado_id
        WHERE r.docente_id = $1 AND r.anio_lectivo_id = $2 AND r.eliminado_en IS NULL
        ORDER BY r.actualizado_en DESC`,
      [docenteId, anioId],
    );
    return filas.map((f) => {
      const puntajes = Object.fromEntries(
        CRITERIOS.map((c) => [c, Number(f[c])]),
      ) as Puntajes;
      const suma = CRITERIOS.reduce((s, c) => s + puntajes[c], 0);
      return {
        id: f.id,
        curso: f.curso,
        aula: f.aula,
        fecha: new Date(f.fecha).toISOString(),
        puntajes,
        promedio: Math.round((suma / CRITERIOS.length) * 10) / 10,
        fortalezas: f.fortalezas,
        mejoras: f.mejoras,
        comentario: f.comentario,
      };
    });
  }
}
