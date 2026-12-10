import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Solicitudes de restablecimiento de contraseña.
 *
 * No hay envío de enlace por correo: el sistema no tiene proveedor de correo,
 * y prometer un mensaje que nunca llega es peor que no ofrecer nada. Lo que sí
 * se puede hacer sin él es dejar constancia: quien no puede entrar lo pide
 * desde el acceso, queda la fila, y administración —que es quien crea las
 * cuentas— la ve y le da una contraseña nueva.
 *
 * Se guarda el correo tal como se escribió y **no** el identificador del
 * usuario: la solicitud existe aunque el correo no corresponda a ninguna
 * cuenta. Es deliberado —la respuesta al portal es la misma en los dos casos,
 * porque distinguirlas permitiría averiguar quién tiene cuenta en el colegio
 * probando direcciones— y además deja ver los intentos con correos que nadie
 * reconoce, que es información útil para quien atiende.
 */
export class SolicitudesDeContrasena1757001000000 implements MigrationInterface {
  name = 'SolicitudesDeContrasena1757001000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE solicitudes_contrasena (
        id            uuid PRIMARY KEY,
        email         citext NOT NULL,
        /* Nulo si el correo no corresponde a ninguna cuenta. */
        usuario_id    uuid REFERENCES usuarios(id) ON DELETE SET NULL,
        ip            varchar(45),
        atendida_en   timestamptz,
        atendida_por  uuid REFERENCES usuarios(id) ON DELETE SET NULL,
        creado_en      timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por     uuid,
        eliminado_en   timestamptz
      )
    `);

    /* Lo que se consulta es «qué queda por atender», así que el índice es
       parcial: las ya resueltas no estorban. */
    await q.query(`
      CREATE INDEX ix_solicitud_pendiente
        ON solicitudes_contrasena (creado_en DESC)
     WHERE atendida_en IS NULL AND eliminado_en IS NULL
    `);

    await q.query(
      `CREATE INDEX ix_solicitud_email ON solicitudes_contrasena (email)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS solicitudes_contrasena`);
  }
}
