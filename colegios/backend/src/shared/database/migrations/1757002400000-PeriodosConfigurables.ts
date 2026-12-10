import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Periodos configurables por el colegio.
 *
 * Hasta ahora el año tenía cuatro bimestres fijos: un `CHECK` impedía un
 * quinto y el nombre «Bimestre» estaba escrito en cada pantalla. Ahora cada
 * año lectivo dice en qué se divide —bimestres, trimestres o semestres— y
 * cuántos tiene, y el colegio mueve sus fechas desde Configuración.
 *
 *  · `anios_lectivos.tipo_periodo`: arranca en «bimestre», que es como
 *    estaban todos.
 *  · El número de un periodo deja de estar acotado a 1–4.
 *  · Su unicidad pasa a contar solo los vigentes: con la restricción de
 *    tabla, un periodo dado de baja bloqueaba para siempre su número, y
 *    quitar un bimestre para volver a añadirlo era imposible.
 */
export class PeriodosConfigurables1757002400000 implements MigrationInterface {
  name = 'PeriodosConfigurables1757002400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anios_lectivos
        ADD COLUMN tipo_periodo varchar(20) NOT NULL DEFAULT 'bimestre',
        ADD CONSTRAINT ck_anio_tipo_periodo
          CHECK (tipo_periodo IN ('bimestre', 'trimestre', 'semestre'))
    `);

    await q.query(
      `ALTER TABLE periodos DROP CONSTRAINT IF EXISTS ck_periodo_numero`,
    );
    await q.query(
      `ALTER TABLE periodos ADD CONSTRAINT ck_periodo_numero CHECK (numero >= 1)`,
    );

    await q.query(
      `ALTER TABLE periodos DROP CONSTRAINT IF EXISTS uq_periodo_por_anio`,
    );
    await q.query(
      `CREATE UNIQUE INDEX uq_periodo_numero_vigente
         ON periodos (anio_lectivo_id, numero) WHERE eliminado_en IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS uq_periodo_numero_vigente`);
    /* Vuelve la restricción de siempre solo si los datos la cumplen: con un
       quinto periodo o números repetidos entre dados de baja, no entraría. */
    await q.query(
      `ALTER TABLE periodos DROP CONSTRAINT IF EXISTS ck_periodo_numero`,
    );
    await q.query(
      `ALTER TABLE periodos ADD CONSTRAINT ck_periodo_numero CHECK (numero BETWEEN 1 AND 4) NOT VALID`,
    );
    await q.query(`
      ALTER TABLE anios_lectivos
        DROP CONSTRAINT IF EXISTS ck_anio_tipo_periodo,
        DROP COLUMN IF EXISTS tipo_periodo
    `);
  }
}
