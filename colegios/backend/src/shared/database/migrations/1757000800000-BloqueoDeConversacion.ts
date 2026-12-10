import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Bloquear un contacto.
 *
 * La pantalla de apoderados ya ofrecía «bloquear», pero solo apagaba el
 * redactor en el navegador: al recargar volvía a estar desbloqueado, y el otro
 * lado nunca se enteraba. La preferencia va donde ya están «silenciada» y
 * «archivada» —en la fila que une al usuario con la conversación— porque es
 * de quien bloquea y no de la conversación: bloquear para uno no puede
 * bloquear para los demás participantes de un grupo.
 */
export class BloqueoDeConversacion1757000800000 implements MigrationInterface {
  name = 'BloqueoDeConversacion1757000800000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE conversacion_participantes
         ADD COLUMN bloqueada boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE conversacion_participantes DROP COLUMN bloqueada`,
    );
  }
}
