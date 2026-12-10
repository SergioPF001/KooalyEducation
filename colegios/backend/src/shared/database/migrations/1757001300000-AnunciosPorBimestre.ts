import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Conserva el bimestre elegido al crear o mover un anuncio. */
export class AnunciosPorBimestre1757001300000 implements MigrationInterface {
  name = 'AnunciosPorBimestre1757001300000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_curso
        ADD COLUMN unidad_id uuid NULL REFERENCES unidades(id) ON DELETE SET NULL
    `);
    await q.query(
      `CREATE INDEX ix_anuncio_unidad ON anuncios_curso (unidad_id, creado_en DESC)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_anuncio_unidad`);
    await q.query(`ALTER TABLE anuncios_curso DROP COLUMN unidad_id`);
  }
}
