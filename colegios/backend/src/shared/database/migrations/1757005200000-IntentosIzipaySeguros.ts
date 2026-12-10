import type { MigrationInterface, QueryRunner } from 'typeorm';

export class IntentosIzipaySeguros1757005200000 implements MigrationInterface {
  name = 'IntentosIzipaySeguros1757005200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE pagos_en_linea
      ADD COLUMN cargo_id uuid REFERENCES cargos(id) ON DELETE RESTRICT,
      ADD COLUMN form_token text`);
    // Las órdenes antiguas carecen de token persistido. Se mantienen para
    // conciliación; solo las nuevas participan en la unicidad.
    await q.query(`CREATE UNIQUE INDEX ux_izipay_intento_activo
      ON pagos_en_linea (matricula_id)
      WHERE estado = 'pendiente' AND form_token IS NOT NULL`);
    await q.query(`CREATE UNIQUE INDEX ux_izipay_transaccion
      ON pagos_en_linea (transaccion_id)
      WHERE transaccion_id IS NOT NULL AND estado = 'pagado'`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX ux_izipay_transaccion`);
    await q.query(`DROP INDEX ux_izipay_intento_activo`);
    await q.query(
      `ALTER TABLE pagos_en_linea DROP COLUMN form_token, DROP COLUMN cargo_id`,
    );
  }
}
