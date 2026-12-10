import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Conserva cada envío de una tarea y los criterios logrados en su corrección. */
export class IntentosDeTareas1757001200000 implements MigrationInterface {
  name = 'IntentosDeTareas1757001200000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE entrega_intentos (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por uuid NULL,
        eliminado_en timestamptz NULL,
        entrega_id uuid NOT NULL REFERENCES entregas(id) ON DELETE CASCADE,
        numero integer NOT NULL CHECK (numero >= 1),
        texto text NULL,
        entregado_en timestamptz NOT NULL,
        estado varchar(20) NOT NULL,
        CONSTRAINT uq_entrega_intento UNIQUE (entrega_id, numero)
      )
    `);
    await q.query(
      `CREATE INDEX ix_entrega_intento_entrega ON entrega_intentos (entrega_id, numero)`,
    );

    await q.query(`
      CREATE TABLE entrega_intento_archivos (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por uuid NULL,
        eliminado_en timestamptz NULL,
        intento_id uuid NOT NULL REFERENCES entrega_intentos(id) ON DELETE CASCADE,
        archivo_id uuid NOT NULL REFERENCES archivos(id) ON DELETE RESTRICT,
        CONSTRAINT uq_entrega_intento_archivo UNIQUE (intento_id, archivo_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_entrega_intento_archivo_intento ON entrega_intento_archivos (intento_id)`,
    );

    /* Las entregas existentes se convierten en su primer intento. */
    await q.query(`
      INSERT INTO entrega_intentos
        (id, creado_en, actualizado_en, creado_por, entrega_id, numero, texto, entregado_en, estado)
      SELECT e.id, e.creado_en, e.actualizado_en, e.creado_por, e.id, 1, e.texto,
             COALESCE(e.entregado_en, e.creado_en), e.estado
        FROM entregas e
       WHERE e.eliminado_en IS NULL AND e.estado <> 'pendiente'
      ON CONFLICT DO NOTHING
    `);
    await q.query(`
      INSERT INTO entrega_intento_archivos
        (id, creado_en, actualizado_en, creado_por, intento_id, archivo_id)
      SELECT ea.id, ea.creado_en, ea.actualizado_en, ea.creado_por, ea.entrega_id, ea.archivo_id
        FROM entrega_archivos ea
        JOIN entrega_intentos ei ON ei.id = ea.entrega_id
       WHERE ea.eliminado_en IS NULL
      ON CONFLICT DO NOTHING
    `);

    await q.query(`
      ALTER TABLE calificaciones
        ADD COLUMN criterios_cumplidos jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE calificaciones DROP COLUMN criterios_cumplidos`);
    await q.query(`DROP TABLE entrega_intento_archivos`);
    await q.query(`DROP TABLE entrega_intentos`);
  }
}
