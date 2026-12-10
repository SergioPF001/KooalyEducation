import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Cada curso del año en curso recibe una sección del temario por periodo
 * configurado. Desde ahora nacen al asignar el curso —`asegurarUnidadesPorPeriodo`—;
 * esto completa los cursos que ya existían, con las que les falten.
 *
 * Mismo criterio que en la aplicación: solo se agregan los números que no
 * existen, contando las unidades con baja lógica, así que una sección que el
 * docente quitó no vuelve.
 */
const TITULO = 'Sin título';

export class SeccionesPorPeriodo1757003200000 implements MigrationInterface {
  name = 'SeccionesPorPeriodo1757003200000';

  async up(q: QueryRunner): Promise<void> {
    const faltantes = (await q.query(
      `SELECT a.id AS asignacion_id, p.numero
         FROM asignaciones a
         JOIN anios_lectivos al ON al.id = a.anio_lectivo_id AND al.estado = 'activo'
         JOIN periodos p ON p.anio_lectivo_id = a.anio_lectivo_id
                        AND p.eliminado_en IS NULL
        WHERE a.eliminado_en IS NULL
          AND NOT EXISTS (
                SELECT 1 FROM unidades u
                 WHERE u.asignacion_id = a.id AND u.numero = p.numero
              )
        ORDER BY a.id, p.numero`,
    )) as { asignacion_id: string; numero: number }[];

    for (const fila of faltantes) {
      await q.query(
        `INSERT INTO unidades (id, asignacion_id, numero, titulo)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ON CONSTRAINT uq_unidad DO NOTHING`,
        [uuidv7(), fila.asignacion_id, fila.numero, TITULO],
      );
    }
  }

  /** Se retiran solo las que siguen como nacieron: sin título propio y vacías. */
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DELETE FROM unidades u
        WHERE u.titulo = $1
          AND u.creado_por IS NULL
          AND NOT EXISTS (SELECT 1 FROM lecciones l WHERE l.unidad_id = u.id)
          AND NOT EXISTS (SELECT 1 FROM anuncios_curso an WHERE an.unidad_id = u.id)
          AND NOT EXISTS (SELECT 1 FROM actividades ac WHERE ac.unidad_id = u.id)`,
      [TITULO],
    );
  }
}
