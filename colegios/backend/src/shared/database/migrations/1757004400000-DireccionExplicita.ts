import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Conserva UNA VEZ la dirección existente; modificar un correo en adelante
 * nunca concede permisos. Este atributo no se admite en los DTO de usuarios.
 */
export class DireccionExplicita1757004400000 implements MigrationInterface {
  name = 'DireccionExplicita1757004400000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE usuarios ADD COLUMN es_super_admin boolean NOT NULL DEFAULT false',
    );
    await q.query(`UPDATE usuarios u SET es_super_admin = true
      WHERE u.eliminado_en IS NULL AND lower(u.email::text) LIKE 'admin%'
        AND EXISTS (SELECT 1 FROM usuario_roles ur JOIN roles r ON r.id = ur.rol_id
          WHERE ur.usuario_id = u.id AND r.codigo = 'admin' AND ur.eliminado_en IS NULL
            AND ur.desde <= CURRENT_DATE AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE))`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE usuarios DROP COLUMN es_super_admin');
  }
}
