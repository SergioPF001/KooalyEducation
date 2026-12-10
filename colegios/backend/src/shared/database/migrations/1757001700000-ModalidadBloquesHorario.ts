import { type MigrationInterface, type QueryRunner } from 'typeorm';

/** Persiste la modalidad para que todos los portales representen la misma clase. */
export class ModalidadBloquesHorario1757001700000 implements MigrationInterface {
  name = 'ModalidadBloquesHorario1757001700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE bloques_horario
        ADD COLUMN modalidad varchar(12) NOT NULL DEFAULT 'presencial',
        ADD CONSTRAINT ck_bloque_modalidad
          CHECK (modalidad IN ('presencial', 'virtual'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE bloques_horario
        DROP CONSTRAINT ck_bloque_modalidad,
        DROP COLUMN modalidad
    `);
  }
}
