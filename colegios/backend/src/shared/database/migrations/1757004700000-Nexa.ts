import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Nexa, la asistente de los portales: las conversaciones de cada cuenta y sus
 * mensajes.
 *
 * Una conversación es de una cuenta en un portal —quien es docente y
 * administra ve en cada portal las suyas—. Archivarla la saca de las activas
 * sin perderla; eliminarla la marca, como el resto del sistema. Los mensajes
 * se guardan de a pares, la pregunta y la respuesta, y solo cuando la
 * respuesta llegó: una pregunta que falló no queda a medias en el historial.
 */
export class Nexa1757004700000 implements MigrationInterface {
  name = 'Nexa1757004700000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE nexa_conversaciones (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        actualizado_en timestamptz NOT NULL DEFAULT now(),
        creado_por uuid NULL,
        eliminado_en timestamptz NULL,
        institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
        usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        portal text NOT NULL
          CONSTRAINT ck_nexa_portal CHECK (portal IN ('alumno', 'apoderado', 'docente', 'admin')),
        archivada_en timestamptz NULL
      )
    `);
    /* El historial se lista por cuenta y portal, lo último primero. */
    await q.query(
      `CREATE INDEX ix_nexa_conversacion_usuario
         ON nexa_conversaciones (usuario_id, portal, actualizado_en DESC)
         WHERE eliminado_en IS NULL`,
    );

    await q.query(`
      CREATE TABLE nexa_mensajes (
        id uuid PRIMARY KEY,
        creado_en timestamptz NOT NULL DEFAULT now(),
        conversacion_id uuid NOT NULL REFERENCES nexa_conversaciones(id) ON DELETE CASCADE,
        rol text NOT NULL
          CONSTRAINT ck_nexa_rol CHECK (rol IN ('usuario', 'asistente')),
        contenido text NOT NULL,
        pensamiento_ms int NULL
      )
    `);
    await q.query(
      `CREATE INDEX ix_nexa_mensaje_conversacion
         ON nexa_mensajes (conversacion_id, creado_en)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE nexa_mensajes`);
    await q.query(`DROP TABLE nexa_conversaciones`);
  }
}
