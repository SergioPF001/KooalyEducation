import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Datos de contacto del emisor. Pertenecen a la institución y no a un recibo
 * concreto para que cada emisión use la identidad vigente configurada por el
 * panel de administración.
 */
export class DatosComprobanteInstitucional1757003700000 implements MigrationInterface {
  name = 'DatosComprobanteInstitucional1757003700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        ADD COLUMN direccion_fiscal varchar(200),
        ADD COLUMN pais varchar(80),
        ADD COLUMN correo_soporte varchar(160),
        ADD COLUMN telefono_soporte varchar(40)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        DROP COLUMN IF EXISTS telefono_soporte,
        DROP COLUMN IF EXISTS correo_soporte,
        DROP COLUMN IF EXISTS pais,
        DROP COLUMN IF EXISTS direccion_fiscal
    `);
  }
}
