import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * La firma de dirección pertenece al colegio, no a una matrícula ni a una
 * boleta particular. Se guarda una sola vez para que todas las emisiones
 * —vista previa, PDF individual y lote de aula— lleven el mismo responsable.
 */
export class NombreDirectorInstitucional1757003000000 implements MigrationInterface {
  name = 'NombreDirectorInstitucional1757003000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        ADD COLUMN director_nombre varchar(160)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        DROP COLUMN IF EXISTS director_nombre
    `);
  }
}
