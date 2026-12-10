import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DisenoCredencialQr1757006200000 implements MigrationInterface {
  name = 'DisenoCredencialQr1757006200000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE instituciones ADD COLUMN diseno_credencial_qr jsonb',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE instituciones DROP COLUMN diseno_credencial_qr');
  }
}
