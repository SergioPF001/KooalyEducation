import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cobros en línea.
 *
 *  · `ajustes_cobro`: por colegio, a dónde puede pagar una familia —cuentas
 *    bancarias, Yape, Plin— y las credenciales de la pasarela (Izipay). Las
 *    dos llaves privadas se guardan cifradas por la aplicación.
 *  · `pagos_en_linea`: cada intento de pago por la pasarela, desde que la
 *    familia abre el formulario hasta que Izipay confirma. El pago de verdad
 *    —con su boleta— se registra recién con esa confirmación.
 *  · El medio «Pago en línea (Izipay)», con el que se registran esos pagos.
 */
export class CobrosEnLinea1757003800000 implements MigrationInterface {
  name = 'CobrosEnLinea1757003800000';

  async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    await q.query(`
      CREATE TABLE ajustes_cobro (
        institucion_id       uuid PRIMARY KEY REFERENCES instituciones(id) ON DELETE CASCADE,
        cuentas_bancarias    jsonb NOT NULL DEFAULT '[]',
        yape_numero          varchar(15),
        yape_titular         varchar(120),
        plin_numero          varchar(15),
        plin_titular         varchar(120),
        instrucciones        varchar(500),
        izipay_activo        boolean NOT NULL DEFAULT false,
        izipay_modo          varchar(12) NOT NULL DEFAULT 'prueba',
        izipay_usuario       varchar(40),
        izipay_clave_publica varchar(200),
        izipay_contrasena    text,
        izipay_clave_hmac    text,
        ${auditoria},
        CONSTRAINT ck_ajustes_cobro_modo CHECK (izipay_modo IN ('prueba','produccion')),
        CONSTRAINT ck_ajustes_cobro_cuentas CHECK (jsonb_typeof(cuentas_bancarias) = 'array')
      )
    `);

    await q.query(`
      CREATE TABLE pagos_en_linea (
        id             uuid PRIMARY KEY,
        institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE RESTRICT,
        matricula_id   uuid NOT NULL REFERENCES matriculas(id) ON DELETE RESTRICT,
        pasarela       varchar(20) NOT NULL DEFAULT 'izipay',
        orden_id       varchar(64) NOT NULL UNIQUE,
        monto          numeric(12,2) NOT NULL,
        moneda         char(3) NOT NULL DEFAULT 'PEN',
        estado         varchar(15) NOT NULL DEFAULT 'pendiente',
        transaccion_id varchar(64),
        pago_id        uuid REFERENCES pagos(id) ON DELETE SET NULL,
        respuesta      jsonb,
        solicitado_por uuid NOT NULL REFERENCES usuarios(id),
        ${auditoria},
        CONSTRAINT ck_pago_en_linea_monto CHECK (monto > 0),
        CONSTRAINT ck_pago_en_linea_estado
          CHECK (estado IN ('pendiente','pagado','rechazado'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_pago_en_linea_matricula ON pagos_en_linea (matricula_id, creado_en DESC)`,
    );

    await q.query(`
      INSERT INTO medios_pago (id, codigo, nombre)
      VALUES (gen_random_uuid(), 'izipay', 'Pago en línea (Izipay)')
      ON CONFLICT (codigo) DO NOTHING
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS pagos_en_linea`);
    await q.query(`DROP TABLE IF EXISTS ajustes_cobro`);
  }
}
