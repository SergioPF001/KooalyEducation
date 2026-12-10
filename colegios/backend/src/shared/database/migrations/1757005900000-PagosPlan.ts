import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Los pagos que el colegio le hace a Kooaly por su plan.
 *
 * No son los pagos de las familias —esos viven en `pagos` y `comprobantes`—:
 * acá el colegio es el cliente y Kooaly quien cobra. Cada fila es un pago
 * recibido y su comprobante, que el panel ofrece en PDF desde Facturación.
 *
 * Los registra Kooaly (`npm run facturacion`), no el colegio: la API solo
 * los lee. El número del comprobante sale de `numero`, una identidad de la
 * tabla, para que dos registros a la vez no puedan repetirlo.
 */
export class PagosPlan1757005900000 implements MigrationInterface {
  name = 'PagosPlan1757005900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE pagos_plan (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
      numero integer GENERATED ALWAYS AS IDENTITY UNIQUE,
      plan varchar(20) NOT NULL
        CHECK (plan IN ('mensual', 'anual', 'personalizado')),
      concepto varchar(200) NOT NULL,
      periodo_desde date NOT NULL,
      periodo_hasta date NOT NULL,
      monto numeric(12, 2) NOT NULL CHECK (monto > 0),
      moneda char(3) NOT NULL DEFAULT 'PEN',
      medio varchar(60) NOT NULL,
      referencia varchar(80),
      pagado_en timestamptz NOT NULL DEFAULT now(),
      anulado_en timestamptz,
      creado_en timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      -- Borrado lógico, como el resto de tablas: el guardia de alcance lo exige.
      -- Anular un pago es otra cosa (\`anulado_en\`): el anulado se sigue viendo.
      eliminado_en timestamptz,
      CONSTRAINT ck_pagos_plan_periodo CHECK (periodo_hasta >= periodo_desde)
    )`);
    await q.query(
      'CREATE INDEX idx_pagos_plan_institucion ON pagos_plan(institucion_id, pagado_en DESC)',
    );
    await q.query('ALTER TABLE pagos_plan ENABLE ROW LEVEL SECURITY');
    await q.query(`CREATE POLICY aislamiento_colegio ON pagos_plan
      USING (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())
      WITH CHECK (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE pagos_plan');
  }
}
