import { Inject, Injectable } from '@nestjs/common';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  GuardaArchivos,
  type GuardianDeArchivos,
} from '../../archivos/domain/guardian-archivos';

/**
 * Autoriza la foto privada de un alumno para quienes lo atienden.
 *
 * El dueño de la cuenta y administración ya pasan por la puerta directa de
 * `ArchivosService`. Este guardián añade dos casos, y nada más:
 *
 *  · sus apoderados vigentes, para el portal de padres;
 *  · los docentes de su aula —los que dictan ahí algún curso y el tutor—,
 *    que lo ven en la nómina, las calificaciones y los comentarios de la
 *    libreta.
 *
 * No hace públicos los avatares: un docente no ve la foto de un alumno al
 * que no le enseña, ni un apoderado la de quien no tutela.
 */
@Injectable()
@GuardaArchivos()
export class GuardianAvatares implements GuardianDeArchivos {
  readonly nombre = 'avatares de alumnos';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    if (
      actor.apoderadoId &&
      (await this.esDePupilo(archivoId, actor.apoderadoId))
    )
      return true;
    if (
      actor.docenteId &&
      (await this.esDeAlumnoSuyo(archivoId, actor.docenteId))
    )
      return true;
    return false;
  }

  private async esDePupilo(
    archivoId: string,
    apoderadoId: string,
  ): Promise<boolean> {
    const filas = await this.bd.consultar<{ permitido: boolean }>(
      `SELECT true AS permitido
         FROM usuarios u
         JOIN alumnos al ON al.usuario_id = u.id
         JOIN apoderado_alumno v ON v.alumno_id = al.id
        WHERE u.avatar_url = $1
          AND v.apoderado_id = $2
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
        LIMIT 1`,
      [`/archivos/${archivoId}`, apoderadoId],
    );

    return filas.length > 0;
  }

  /** El alumno está matriculado hoy en un aula que el docente dicta o tutela. */
  private async esDeAlumnoSuyo(
    archivoId: string,
    docenteId: string,
  ): Promise<boolean> {
    const filas = await this.bd.consultar<{ permitido: boolean }>(
      `SELECT true AS permitido
         FROM usuarios u
         JOIN alumnos al   ON al.usuario_id = u.id
         JOIN matriculas m ON m.alumno_id = al.id
                          AND m.estado = 'activa'
                          AND m.eliminado_en IS NULL
         JOIN aulas au     ON au.id = m.aula_id AND au.eliminado_en IS NULL
        WHERE u.avatar_url = $1
          AND (
                au.tutor_docente_id = $2
             OR EXISTS (
                  SELECT 1
                    FROM asignaciones a
                   WHERE a.aula_id = m.aula_id
                     AND a.docente_id = $2
                     AND a.eliminado_en IS NULL
                )
          )
        LIMIT 1`,
      [`/archivos/${archivoId}`, docenteId],
    );

    return filas.length > 0;
  }
}
