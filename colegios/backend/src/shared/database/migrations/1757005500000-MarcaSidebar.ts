import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MarcaSidebar1757005500000 implements MigrationInterface {
  name = 'MarcaSidebar1757005500000';
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE instituciones ADD COLUMN marca_sidebar_svg text');
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE instituciones DROP COLUMN marca_sidebar_svg');
  }
}
