import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Una respuesta de tipo «adjuntar» admitía un solo archivo: `respuestas.archivo_id`
 * es una columna, no una lista. El alumno sí podía elegir varios al rendir, pero
 * solo el primero llegaba a guardarse —y era el único que la revisión del
 * docente podía mostrar—. Se reemplaza por una tabla de enlace, igual que
 * `entrega_archivos`/`entrega_intento_archivos` para las tareas normales.
 */
export class RespuestasConVariosArchivos1757001500000 implements MigrationInterface {
  name = 'RespuestasConVariosArchivos1757001500000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE respuesta_archivos (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por uuid NULL,
        eliminado_en timestamptz NULL,
        respuesta_id uuid NOT NULL REFERENCES respuestas(id) ON DELETE CASCADE,
        archivo_id uuid NOT NULL REFERENCES archivos(id) ON DELETE RESTRICT,
        CONSTRAINT uq_respuesta_archivo UNIQUE (respuesta_id, archivo_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_respuesta_archivo_respuesta ON respuesta_archivos (respuesta_id)`,
    );
    await q.query(
      `CREATE INDEX ix_respuesta_archivo_archivo ON respuesta_archivos (archivo_id)`,
    );

    /* El id de la respuesta sirve tal cual para el enlace: antes de esta
       migración era, como mucho, un archivo por respuesta. */
    await q.query(`
      INSERT INTO respuesta_archivos
        (id, creado_en, actualizado_en, creado_por, respuesta_id, archivo_id)
      SELECT r.id, r.creado_en, r.actualizado_en, r.creado_por, r.id, r.archivo_id
        FROM respuestas r
       WHERE r.archivo_id IS NOT NULL
      ON CONFLICT DO NOTHING
    `);

    await q.query(`ALTER TABLE respuestas DROP COLUMN archivo_id`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE respuestas ADD COLUMN archivo_id uuid NULL`);
    /* De vuelta a un solo archivo por respuesta: si había varios, se queda
       con uno cualquiera, que es lo máximo que la columna vieja podía guardar. */
    await q.query(`
      UPDATE respuestas r
         SET archivo_id = ra.archivo_id
        FROM respuesta_archivos ra
       WHERE ra.respuesta_id = r.id
    `);
    await q.query(`DROP TABLE respuesta_archivos`);
  }
}
