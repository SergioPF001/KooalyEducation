import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede abrir el archivo de una entrega.
 *
 * Cuatro caminos, en dos familias: los adjuntos de una tarea normal, en
 * `entrega_archivos`, y los que se suben como respuesta a una pregunta de
 * tipo "archivo" dentro de una evaluación, en `respuesta_archivos` —una
 * tabla completamente distinta, porque la respuesta cuelga del intento, no
 * de la entrega. Cada familia repite el mismo trío de perfiles:
 *
 *  · el alumno que la entregó (o que rindió el intento);
 *  · el docente de la asignación de esa actividad —no cualquier docente: el de
 *    ese curso y esa aula—;
 *  · el apoderado vigente del alumno, que tiene derecho a ver lo que su hijo
 *    presentó.
 *
 * Se resuelven en una sola consulta con dos `EXISTS` alternativos en lugar de
 * dos consultas encadenadas. La mayoría de las peticiones las hace el docente
 * corrigiendo una tarea normal, que es el primer camino: encadenando, pagaría
 * siempre la comprobación del segundo para nada.
 */
@Injectable()
@GuardaArchivos()
export class GuardianArchivosEntrega implements GuardianDeArchivos {
  readonly nombre = 'archivos de entregas';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    /* Sin ninguno de los tres perfiles no hay nada que comprobar, y así se
       evita una consulta por cada archivo que mira un administrativo. */
    if (!actor.alumnoId && !actor.docenteId && !actor.apoderadoId) return false;

    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
        WHERE EXISTS (
                SELECT 1
                  FROM entrega_archivos ea
                  JOIN entregas e     ON e.id = ea.entrega_id
                  JOIN actividades ac ON ac.id = e.actividad_id
                  JOIN asignaciones asg ON asg.id = ac.asignacion_id
                 WHERE ea.archivo_id = $1
                   AND ea.eliminado_en IS NULL
                   AND (
                         e.alumno_id = $2
                      OR asg.docente_id = $3
                      OR EXISTS (
                           SELECT 1
                             FROM apoderado_alumno v
                            WHERE v.alumno_id = e.alumno_id
                              AND v.apoderado_id = $4
                              AND v.eliminado_en IS NULL
                              AND v.desde <= CURRENT_DATE
                              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
                         )
                   )
              )
           OR EXISTS (
                SELECT 1
                  FROM respuesta_archivos ra
                  JOIN respuestas r     ON r.id = ra.respuesta_id
                  JOIN intentos_evaluacion it ON it.id = r.intento_id
                  JOIN evaluaciones ev  ON ev.id = it.evaluacion_id
                  JOIN actividades ac   ON ac.id = ev.actividad_id
                  JOIN asignaciones asg ON asg.id = ac.asignacion_id
                 WHERE ra.archivo_id = $1
                   AND ra.eliminado_en IS NULL
                   AND r.eliminado_en IS NULL
                   AND (
                         it.alumno_id = $2
                      OR asg.docente_id = $3
                      OR EXISTS (
                           SELECT 1
                             FROM apoderado_alumno v
                            WHERE v.alumno_id = it.alumno_id
                              AND v.apoderado_id = $4
                              AND v.eliminado_en IS NULL
                              AND v.desde <= CURRENT_DATE
                              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
                         )
                   )
              )`,
      [archivoId, actor.alumnoId, actor.docenteId, actor.apoderadoId],
    );

    return filas.length > 0;
  }
}
