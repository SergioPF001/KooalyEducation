import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Mensajería, foro y notificaciones. */
export class Comunicacion1757000500000 implements MigrationInterface {
  name = 'Comunicacion1757000500000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    // ── Mensajería ──────────────────────────────────────────
    await q.query(`
      CREATE TABLE conversaciones (
        id                uuid PRIMARY KEY,
        tipo              varchar(10) NOT NULL,
        titulo            varchar(120),
        contexto_tipo     varchar(20),
        contexto_id       uuid,
        ultimo_mensaje_en timestamptz,
        ${auditoria},
        CONSTRAINT ck_conversacion_tipo CHECK (tipo IN ('directa','grupo'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_conversacion_actividad ON conversaciones (ultimo_mensaje_en DESC)`,
    );

    await q.query(`
      CREATE TABLE conversacion_participantes (
        id              uuid PRIMARY KEY,
        conversacion_id uuid NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
        usuario_id      uuid NOT NULL REFERENCES usuarios(id)       ON DELETE CASCADE,
        leido_hasta     timestamptz,
        silenciada      boolean NOT NULL DEFAULT false,
        archivada       boolean NOT NULL DEFAULT false,
        salio_en        timestamptz,
        ${auditoria},
        CONSTRAINT uq_participante UNIQUE (conversacion_id, usuario_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_participante_usuario ON conversacion_participantes (usuario_id)`,
    );

    await q.query(`
      CREATE TABLE mensajes (
        id              uuid PRIMARY KEY,
        conversacion_id uuid NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
        autor_id        uuid NOT NULL REFERENCES usuarios(id)       ON DELETE CASCADE,
        cuerpo          text NOT NULL,
        responde_a_id   uuid REFERENCES mensajes(id) ON DELETE SET NULL,
        enviado_en      timestamptz NOT NULL,
        editado_en      timestamptz,
        ${auditoria}
      )
    `);

    /* El hilo se lee de lo más nuevo a lo más viejo y se pagina por cursor:
       este índice es el que hace que la página N cueste lo mismo que la 1. */
    await q.query(`
      CREATE INDEX ix_mensaje_conversacion
        ON mensajes (conversacion_id, enviado_en DESC, id DESC)
    `);

    await q.query(`
      CREATE TABLE mensaje_adjuntos (
        id         uuid PRIMARY KEY,
        mensaje_id uuid NOT NULL REFERENCES mensajes(id) ON DELETE CASCADE,
        archivo_id uuid NOT NULL,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_mensaje_adjunto ON mensaje_adjuntos (mensaje_id)`,
    );

    // ── Notificaciones ──────────────────────────────────────
    await q.query(`
      CREATE TABLE notificaciones (
        id               uuid PRIMARY KEY,
        usuario_id       uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        tipo             varchar(30)  NOT NULL,
        titulo           varchar(200) NOT NULL,
        cuerpo           text,
        enlace           varchar(300),
        leida_en         timestamptz,
        origen_evento_id uuid,
        ${auditoria}
      )
    `);
    await q.query(`
      CREATE INDEX ix_notificacion_usuario
        ON notificaciones (usuario_id, creado_en DESC, id DESC)
    `);
    /* El contador de «sin leer» de la campana: índice parcial, porque lo leído
       es la inmensa mayoría y no hace falta en el índice. */
    await q.query(`
      CREATE INDEX ix_notificacion_sin_leer
        ON notificaciones (usuario_id)
        WHERE leida_en IS NULL AND eliminado_en IS NULL
    `);

    /* Idempotencia del reparto: la bandeja de salida entrega al menos una vez,
       así que sin esto un reintento duplicaría el aviso en la bandeja. */
    await q.query(`
      CREATE UNIQUE INDEX uq_notificacion_origen
        ON notificaciones (usuario_id, origen_evento_id)
        WHERE origen_evento_id IS NOT NULL
    `);

    await q.query(`
      CREATE TABLE preferencias_notificacion (
        id         uuid PRIMARY KEY,
        usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        tipo       varchar(30) NOT NULL,
        in_app     boolean NOT NULL DEFAULT true,
        correo     boolean NOT NULL DEFAULT false,
        push       boolean NOT NULL DEFAULT false,
        ${auditoria},
        CONSTRAINT uq_preferencia UNIQUE (usuario_id, tipo)
      )
    `);

    // ── Foro ────────────────────────────────────────────────
    await q.query(`
      CREATE TABLE foro_categorias (
        id     uuid PRIMARY KEY,
        nombre varchar(60) NOT NULL UNIQUE,
        grupo  varchar(15) NOT NULL,
        color  varchar(30),
        ${auditoria},
        CONSTRAINT ck_categoria_grupo CHECK (grupo IN ('materia','tipo'))
      )
    `);

    await q.query(`
      CREATE TABLE foro_posts (
        id                uuid PRIMARY KEY,
        autor_id          uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        titulo            varchar(200) NOT NULL,
        cuerpo            text NOT NULL,
        votos             int NOT NULL DEFAULT 0,
        respuestas_cuenta int NOT NULL DEFAULT 0,
        fijado            boolean NOT NULL DEFAULT false,
        cerrado           boolean NOT NULL DEFAULT false,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_post_actividad ON foro_posts (creado_en DESC)`,
    );
    await q.query(
      `CREATE INDEX ix_post_votos ON foro_posts (votos DESC, creado_en DESC)`,
    );

    await q.query(`
      CREATE TABLE foro_post_categorias (
        id           uuid PRIMARY KEY,
        post_id      uuid NOT NULL REFERENCES foro_posts(id)      ON DELETE CASCADE,
        categoria_id uuid NOT NULL REFERENCES foro_categorias(id) ON DELETE CASCADE,
        ${auditoria},
        CONSTRAINT uq_post_categoria UNIQUE (post_id, categoria_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_post_categoria ON foro_post_categorias (post_id)`,
    );

    await q.query(`
      CREATE TABLE foro_respuestas (
        id            uuid PRIMARY KEY,
        post_id       uuid NOT NULL REFERENCES foro_posts(id) ON DELETE CASCADE,
        autor_id      uuid NOT NULL REFERENCES usuarios(id)   ON DELETE CASCADE,
        cuerpo        text NOT NULL,
        responde_a_id uuid REFERENCES foro_respuestas(id) ON DELETE SET NULL,
        votos         int NOT NULL DEFAULT 0,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_respuesta_post ON foro_respuestas (post_id, creado_en)`,
    );

    await q.query(`
      CREATE TABLE foro_votos (
        id            uuid PRIMARY KEY,
        usuario_id    uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        objetivo_tipo varchar(12) NOT NULL,
        objetivo_id   uuid NOT NULL,
        valor         int NOT NULL,
        ${auditoria},
        CONSTRAINT uq_voto UNIQUE (usuario_id, objetivo_tipo, objetivo_id),
        CONSTRAINT ck_voto_valor CHECK (valor IN (-1, 1)),
        CONSTRAINT ck_voto_tipo  CHECK (objetivo_tipo IN ('post','respuesta'))
      )
    `);
    await q.query(`CREATE INDEX ix_voto_objetivo ON foro_votos (objetivo_id)`);

    /* El recuento se mantiene aquí y no en el servicio: si lo llevara la
       aplicación, bastaría un camino que olvidara actualizarlo para que el
       orden del foro dejara de tener sentido. */
    await q.query(`
      CREATE OR REPLACE FUNCTION fn_recuenta_votos() RETURNS trigger AS $$
      DECLARE
        objetivo_tipo_v varchar(12);
        objetivo_id_v   uuid;
        total           int;
      BEGIN
        objetivo_tipo_v := COALESCE(NEW.objetivo_tipo, OLD.objetivo_tipo);
        objetivo_id_v   := COALESCE(NEW.objetivo_id, OLD.objetivo_id);

        SELECT COALESCE(SUM(valor), 0) INTO total
          FROM foro_votos
         WHERE objetivo_id = objetivo_id_v
           AND objetivo_tipo = objetivo_tipo_v
           AND eliminado_en IS NULL;

        IF objetivo_tipo_v = 'post' THEN
          UPDATE foro_posts SET votos = total WHERE id = objetivo_id_v;
        ELSE
          UPDATE foro_respuestas SET votos = total WHERE id = objetivo_id_v;
        END IF;

        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `);

    await q.query(`
      CREATE TRIGGER tg_recuenta_votos
        AFTER INSERT OR UPDATE OR DELETE ON foro_votos
        FOR EACH ROW EXECUTE FUNCTION fn_recuenta_votos()
    `);

    /* Igual con el número de respuestas del hilo. */
    await q.query(`
      CREATE OR REPLACE FUNCTION fn_recuenta_respuestas() RETURNS trigger AS $$
      DECLARE
        post_id_v uuid;
        total     int;
      BEGIN
        post_id_v := COALESCE(NEW.post_id, OLD.post_id);

        SELECT COUNT(*) INTO total
          FROM foro_respuestas
         WHERE post_id = post_id_v AND eliminado_en IS NULL;

        UPDATE foro_posts SET respuestas_cuenta = total WHERE id = post_id_v;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `);

    await q.query(`
      CREATE TRIGGER tg_recuenta_respuestas
        AFTER INSERT OR UPDATE OR DELETE ON foro_respuestas
        FOR EACH ROW EXECUTE FUNCTION fn_recuenta_respuestas()
    `);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DROP TRIGGER IF EXISTS tg_recuenta_respuestas ON foro_respuestas`,
    );
    await q.query(`DROP TRIGGER IF EXISTS tg_recuenta_votos ON foro_votos`);
    await q.query(`DROP FUNCTION IF EXISTS fn_recuenta_respuestas()`);
    await q.query(`DROP FUNCTION IF EXISTS fn_recuenta_votos()`);

    for (const tabla of [
      'foro_votos',
      'foro_respuestas',
      'foro_post_categorias',
      'foro_posts',
      'foro_categorias',
      'preferencias_notificacion',
      'notificaciones',
      'mensaje_adjuntos',
      'mensajes',
      'conversacion_participantes',
      'conversaciones',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
