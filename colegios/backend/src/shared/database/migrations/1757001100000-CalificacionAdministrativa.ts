import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Conserva la autoría real cuando dirección corrige una entrega. Antes
 * `calificado_por` solo podía apuntar a docentes, lo que obligaba a impedir
 * una operación administrativa legítima o, peor, a atribuírsela a otra
 * persona. La nueva referencia es al usuario y el campo docente permanece
 * para compatibilidad y reportes pedagógicos.
 */
export class CalificacionAdministrativa1757001100000 implements MigrationInterface {
  name = 'CalificacionAdministrativa1757001100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE calificaciones ALTER COLUMN calificado_por DROP NOT NULL',
    );
    await queryRunner.query(`
      ALTER TABLE calificaciones
        ADD COLUMN calificado_por_usuario_id uuid
          REFERENCES usuarios(id) ON DELETE SET NULL
    `);
    await queryRunner.query(`
      UPDATE calificaciones c
         SET calificado_por_usuario_id = d.usuario_id
        FROM docentes d
       WHERE d.id = c.calificado_por
    `);
    await queryRunner.query(
      'CREATE INDEX ix_calificacion_usuario ON calificaciones(calificado_por_usuario_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX ix_calificacion_usuario');
    await queryRunner.query(
      'ALTER TABLE calificaciones DROP COLUMN calificado_por_usuario_id',
    );
    await queryRunner.query(
      'ALTER TABLE calificaciones ALTER COLUMN calificado_por SET NOT NULL',
    );
  }
}
