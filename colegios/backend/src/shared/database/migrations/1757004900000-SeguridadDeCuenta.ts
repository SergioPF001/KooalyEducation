import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Las preferencias de seguridad que cada cuenta maneja desde su perfil:
 *
 *  · `dos_pasos_activo`: pedir un código por correo al entrar desde una IP
 *    que la cuenta todavía no verificó. Encendida por omisión; el personal
 *    con acceso administrativo la tiene obligatoria y no la puede apagar.
 *  · `avisos_inicio_sesion`: avisar por correo cuando se entra desde una IP
 *    que la cuenta nunca usó. Encendida por omisión.
 *
 * El índice sirve a esa última pregunta —¿esta cuenta ya entró alguna vez
 * desde esta IP?—, que se hace en cada inicio de sesión.
 */
export class SeguridadDeCuenta1757004900000 implements MigrationInterface {
  name = 'SeguridadDeCuenta1757004900000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE usuarios
         ADD COLUMN dos_pasos_activo boolean NOT NULL DEFAULT true,
         ADD COLUMN avisos_inicio_sesion boolean NOT NULL DEFAULT true`,
    );
    await q.query(
      `CREATE INDEX ix_seg_sesion_usuario_ip ON sesiones_acceso (usuario_id, ip)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_seg_sesion_usuario_ip`);
    await q.query(
      `ALTER TABLE usuarios
         DROP COLUMN avisos_inicio_sesion,
         DROP COLUMN dos_pasos_activo`,
    );
  }
}
