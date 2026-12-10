import type { MigrationInterface, QueryRunner } from 'typeorm';

/** El ámbito queda persistido para impedir reutilizar un adjunto cualquiera
 * como avatar y para que la auditoría sepa para qué se subió cada archivo. */
export class AmbitoYAvatarSeguro1757003100000 implements MigrationInterface {
  name = 'AmbitoYAvatarSeguro1757003100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE archivos ADD COLUMN ambito varchar(30) NOT NULL DEFAULT 'contenido'`,
    );
    await q.query(
      `CREATE INDEX ix_archivo_ambito ON archivos (ambito) WHERE eliminado_en IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_archivo_ambito`);
    await q.query(`ALTER TABLE archivos DROP COLUMN IF EXISTS ambito`);
  }
}
