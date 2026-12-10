import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede abrir el material de una lección.
 *
 * El archivo llega por el bloque de contenido, que guarda su identificador
 * dentro del `jsonb`. La condición `contenido->>'archivoId' = $1` se resuelve
 * con el índice funcional que crea la migración: sin él, cada descarga de una
 * separata recorrería la tabla entera de bloques.
 *
 * Ve el material quien esté en la asignación: el docente que la dicta, los
 * alumnos matriculados en su aula y los apoderados de esos alumnos. Nada de
 * comprobar si la lección está publicada —eso decide si aparece en el temario;
 * aquí lo que se comprueba es la pertenencia—.
 */
@Injectable()
@GuardaArchivos()
export class GuardianMaterialContenido implements GuardianDeArchivos {
  readonly nombre = 'material de contenido';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    if (!actor.alumnoId && !actor.docenteId && !actor.apoderadoId) return false;

    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM asignaciones a
        WHERE (
              EXISTS (
                SELECT 1
                  FROM bloques_contenido b
                  JOIN lecciones l ON l.id = b.leccion_id
                  JOIN unidades u ON u.id = l.unidad_id
                 WHERE u.asignacion_id = a.id
                   AND b.contenido->>'archivoId' = $1
                   AND b.eliminado_en IS NULL
              )
              OR EXISTS (
                SELECT 1
                  FROM anuncios_curso an
                 WHERE an.asignacion_id = a.id
                   AND an.cuerpo @> jsonb_build_array(jsonb_build_object('archivoId', $1::text))
                   AND an.publicado_en IS NOT NULL
                   AND an.eliminado_en IS NULL
              )
            )
          AND a.eliminado_en IS NULL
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
