import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Las clases en vivo: la reunión de Google Meet que un docente abre para una
 * de sus asignaciones.
 *
 * El enlace lo genera Google al crear el evento en el calendario de la cuenta
 * organizadora; acá se guarda junto con el id de ese evento, que es lo que
 * hace falta para borrarlo si algo falla después. La fila solo existe si
 * Google respondió: no hay clases a medio crear sin enlace.
 */
export class ClasesEnVivo1757004100000 implements MigrationInterface {
  name = 'ClasesEnVivo1757004100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE clases_en_vivo (
        id                uuid PRIMARY KEY,
        asignacion_id     uuid NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        titulo            varchar(200) NOT NULL,
        inicia_en         timestamptz NOT NULL,
        termina_en        timestamptz NOT NULL,
        meet_url          varchar(300) NOT NULL,
        google_evento_id  varchar(200) NOT NULL,
        creado_en         timestamptz NOT NULL DEFAULT now(),
        actualizado_en    timestamptz NOT NULL DEFAULT now(),
        creado_por        uuid,
        eliminado_en      timestamptz,
        CONSTRAINT ck_clase_en_vivo_franja CHECK (termina_en > inicia_en)
      )
    `);
    /* Lo que más se pregunta: la clase vigente de una asignación. */
    await q.query(`
      CREATE INDEX ix_clase_en_vivo_asignacion
        ON clases_en_vivo (asignacion_id, termina_en)
        WHERE eliminado_en IS NULL
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS clases_en_vivo`);
  }
}
