import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El plan contratado por el colegio: mensual, anual o personalizado.
 *
 * Lo fija Kooaly según el contrato, no el colegio: no hay escritura desde la
 * API. El colegio que ya existe trabaja con un acuerdo a medida, de ahí el
 * valor por defecto.
 */
export class PlanInstitucion1757005800000 implements MigrationInterface {
  name = 'PlanInstitucion1757005800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        ADD COLUMN plan varchar(20) NOT NULL DEFAULT 'personalizado',
        ADD CONSTRAINT ck_institucion_plan
          CHECK (plan IN ('mensual', 'anual', 'personalizado'))
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        DROP CONSTRAINT IF EXISTS ck_institucion_plan,
        DROP COLUMN IF EXISTS plan
    `);
  }
}
