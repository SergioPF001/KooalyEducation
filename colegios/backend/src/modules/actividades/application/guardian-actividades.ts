import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede abrir el material que el docente adjuntó al crear una tarea o
 * evaluación.
 *
 * Ese adjunto no cuelga de una columna propia ni de una tabla de enlace: va
 * dentro de `consigna`, en el arreglo `configuracion.archivos` del bloque de
 * configuración que arma el portal de profesores (`consignaDeActividad`). Se
 * busca por contención (`act.consigna @> …`) y no recorriendo el arreglo a
 * mano porque así puede apoyarse en el índice GIN de la migración
 * `IndiceArchivosDeActividad`: sin él, cada vista previa recorrería la tabla
 * de actividades entera.
 *
 * Mismo trío que el material de una lección: el docente de la asignación, los
 * alumnos matriculados en su aula y los apoderados vigentes de esos alumnos.
 */
@Injectable()
@GuardaArchivos()
export class GuardianMaterialActividad implements GuardianDeArchivos {
  readonly nombre = 'material de actividad';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    if (!actor.alumnoId && !actor.docenteId && !actor.apoderadoId) return false;

    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM actividades act
         JOIN asignaciones a ON a.id = act.asignacion_id
        WHERE act.eliminado_en IS NULL
          AND act.consigna @> jsonb_build_array(
                jsonb_build_object(
                  'configuracion', jsonb_build_object(
                    'archivos', jsonb_build_array(
                      jsonb_build_object('archivoId', $1::text)
                    )
                  )
                )
              )
          AND (
                a.docente_id = $2
             OR EXISTS (
                  SELECT 1
                    FROM matriculas m
                   WHERE m.aula_id = a.aula_id
                     AND m.estado = 'activa'
                     AND m.eliminado_en IS NULL
                     AND (
                           m.alumno_id = $3
                        OR EXISTS (
                             SELECT 1
                               FROM apoderado_alumno v
                              WHERE v.alumno_id = m.alumno_id
                                AND v.apoderado_id = $4
                                AND v.eliminado_en IS NULL
                                AND v.desde <= CURRENT_DATE
                                AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
                           )
                     )
                )
          )
        LIMIT 1`,
      [archivoId, actor.docenteId, actor.alumnoId, actor.apoderadoId],
    );

    return filas.length > 0;
  }
}

/**
 * Quién puede abrir el material del enunciado de una pregunta de evaluación.
 *
 * El mismo trío que el material de la actividad: el docente de la
 * asignación, los alumnos matriculados en su aula y sus apoderados vigentes.
 * Se busca por la tabla de enlace `pregunta_archivos`, indexada por archivo.
 */
@Injectable()
@GuardaArchivos()
export class GuardianMaterialPregunta implements GuardianDeArchivos {
  readonly nombre = 'material de pregunta';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    if (!actor.alumnoId && !actor.docenteId && !actor.apoderadoId) return false;

    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM pregunta_archivos pa
         JOIN preguntas p     ON p.id = pa.pregunta_id
         JOIN evaluaciones ev ON ev.id = p.evaluacion_id
         JOIN actividades act ON act.id = ev.actividad_id AND act.eliminado_en IS NULL
         JOIN asignaciones a  ON a.id = act.asignacion_id
        WHERE pa.archivo_id = $1
          AND pa.eliminado_en IS NULL
          AND (
                a.docente_id = $2
             OR EXISTS (
                  SELECT 1
                    FROM matriculas m
                   WHERE m.aula_id = a.aula_id
                     AND m.estado = 'activa'
                     AND m.eliminado_en IS NULL
                     AND (
                           m.alumno_id = $3
                        OR EXISTS (
                             SELECT 1
                               FROM apoderado_alumno v
                              WHERE v.alumno_id = m.alumno_id
                                AND v.apoderado_id = $4
                                AND v.eliminado_en IS NULL
                                AND v.desde <= CURRENT_DATE
                                AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
                           )
                     )
                )
          )
        LIMIT 1`,
      [archivoId, actor.docenteId, actor.alumnoId, actor.apoderadoId],
    );

    return filas.length > 0;
  }
}
