import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El foro pasa de público-para-todo-el-colegio a privado por aula.
 *
 * Los únicos `foro_posts` que existen hoy son datos de demostración
 * (`demo.seed.ts`), así que se borran antes de agregar la columna
 * obligatoria: no hay nada real que migrar, y una columna `NOT NULL` sin
 * valor por defecto no se puede agregar sobre filas existentes sin uno.
 * `foro_votos` se borra primero porque no tiene cascada declarada desde
 * `foro_posts` —su FK apunta a `usuarios`, no a `foro_posts`, ya que un voto
 * puede recaer en una respuesta—; `foro_posts` sí cae en cascada sobre
 * `foro_respuestas` y `foro_post_categorias`.
 */
export class ForoPorAula1757001100000 implements MigrationInterface {
  name = 'ForoPorAula1757001100000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`DELETE FROM foro_votos`);
    await q.query(`DELETE FROM foro_posts`);

    await q.query(`
      ALTER TABLE foro_posts
        ADD COLUMN aula_id uuid NOT NULL REFERENCES aulas(id) ON DELETE CASCADE
    `);

    await q.query(
      `CREATE INDEX ix_post_aula ON foro_posts (aula_id, creado_en DESC)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_post_aula`);
    await q.query(`ALTER TABLE foro_posts DROP COLUMN aula_id`);
  }
}
