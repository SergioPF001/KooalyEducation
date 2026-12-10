import type { MigrationInterface, QueryRunner } from 'typeorm';

export class LogoOscuroInstitucional1757005600000 implements MigrationInterface {
  name = 'LogoOscuroInstitucional1757005600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE instituciones ADD COLUMN logo_oscuro_archivo_id uuid');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE instituciones DROP COLUMN logo_oscuro_archivo_id');
  }
}
