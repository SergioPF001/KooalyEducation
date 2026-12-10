import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El material del enunciado de una pregunta: la imagen o el archivo que el
 * docente adjunta a una pregunta de escribir o de adjuntar.
 *
 * El editor ya dejaba adjuntarlo, pero no había dónde guardarlo: la pregunta
 * no tenía relación con `archivos`, así que al volver a abrir la evaluación
 * el material había desaparecido y el alumno nunca llegaba a verlo. Es una
 * tabla de enlace, como `respuesta_archivos`, con su orden.
 */
export class ArchivosDePreguntas1757004600000 implements MigrationInterface {
  name = 'ArchivosDePreguntas1757004600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE pregunta_archivos (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por uuid NULL,
        eliminado_en timestamptz NULL,
        pregunta_id uuid NOT NULL REFERENCES preguntas(id) ON DELETE CASCADE,
        archivo_id uuid NOT NULL REFERENCES archivos(id) ON DELETE RESTRICT,
        orden int NOT NULL DEFAULT 0,
        CONSTRAINT uq_pregunta_archivo UNIQUE (pregunta_id, archivo_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_pregunta_archivo_pregunta ON pregunta_archivos (pregunta_id)`,
    );
    /* El guardián de archivos busca por archivo: sin este índice, cada vista
       previa recorrería la tabla entera. */
    await q.query(
      `CREATE INDEX ix_pregunta_archivo_archivo ON pregunta_archivos (archivo_id)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE pregunta_archivos`);
  }
}
