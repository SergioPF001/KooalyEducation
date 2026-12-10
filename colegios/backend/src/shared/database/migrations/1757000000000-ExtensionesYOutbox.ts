import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cimientos: extensiones de PostgreSQL y la bandeja de salida.
 *
 * Va primera porque todo lo demás la necesita. Las extensiones no se pueden
 * crear a mitad de camino sin bloquear, y la bandeja tiene que existir antes
 * del primer caso de uso que publique un evento.
 */
export class ExtensionesYOutbox1757000000000 implements MigrationInterface {
  name = 'ExtensionesYOutbox1757000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    /* citext: correos que no distinguen mayúsculas sin ensuciar cada consulta
       con LOWER(), que además impediría usar el índice. */
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext`);

    /* btree_gist: necesaria para las restricciones EXCLUDE del horario, que
       combinan igualdad (docente, día) con solape de rangos horarios. */
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

    /* pg_trgm: búsqueda por nombre parcial en las nóminas, que es lo que hacen
       los exploradores de los cuatro portales. */
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);

    await queryRunner.query(`
      CREATE TABLE outbox_eventos (
        id             uuid        PRIMARY KEY,
        tipo           varchar(80) NOT NULL,
        agregado_tipo  varchar(60) NOT NULL,
        agregado_id    uuid        NOT NULL,
        carga          jsonb       NOT NULL,
        actor_id       uuid,
        ocurrido_en    timestamptz NOT NULL,
        publicado_en   timestamptz,
        intentos       int         NOT NULL DEFAULT 0,
        reintentar_en  timestamptz,
        ultimo_error   text,
        creado_en      timestamptz NOT NULL DEFAULT now()
      )
    `);

    /* El despachador solo mira lo pendiente. Un índice parcial mantiene el
       índice del tamaño de la cola —decenas de filas— y no del histórico
       completo, que crecerá a millones. */
    await queryRunner.query(`
      CREATE INDEX ix_outbox_pendientes
        ON outbox_eventos (ocurrido_en)
        WHERE publicado_en IS NULL
    `);

    /* Para rastrear qué se emitió sobre una entidad concreta al investigar. */
    await queryRunner.query(`
      CREATE INDEX ix_outbox_agregado
        ON outbox_eventos (agregado_tipo, agregado_id, ocurrido_en DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS outbox_eventos`);
    /* Las extensiones no se retiran: pueden estar en uso por otras tablas y
       quitarlas es más peligroso que dejarlas. */
  }
}
