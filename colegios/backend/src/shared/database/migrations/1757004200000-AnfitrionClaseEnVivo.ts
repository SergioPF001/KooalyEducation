import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * La última vez que el anfitrión estuvo dentro de la reunión de una clase en
 * vivo. El monitor la renueva mientras lo ve en Meet, y cuando deja de verlo
 * por un rato da la clase por terminada. Nula mientras no haya entrado.
 */
export class AnfitrionClaseEnVivo1757004200000 implements MigrationInterface {
  name = 'AnfitrionClaseEnVivo1757004200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE clases_en_vivo ADD COLUMN anfitrion_visto_en timestamptz NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE clases_en_vivo DROP COLUMN IF EXISTS anfitrion_visto_en`,
    );
  }
}
