import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Las secciones que Nexa sugiere con cada respuesta: los botones que el chat
 * muestra para ir directo a ellas. Se guardan sus ids y se traducen a ruta y
 * título al leer, así una sección que cambia de ruta no deja botones rotos en
 * el historial.
 */
export class NexaSecciones1757004800000 implements MigrationInterface {
  name = 'NexaSecciones1757004800000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE nexa_mensajes ADD COLUMN secciones text[] NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE nexa_mensajes DROP COLUMN secciones`);
  }
}
