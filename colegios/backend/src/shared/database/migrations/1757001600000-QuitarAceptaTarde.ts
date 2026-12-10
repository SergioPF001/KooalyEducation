import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `acepta_tarde` dejaba una actividad cerrada admitir entregas de todos modos
 * si el docente la marcaba así. El problema: no había ningún lugar del portal
 * de profesores donde marcarla, así que nunca pasaba de `false` salvo por una
 * edición directa en la base —y aun así, la regla del colegio es que el plazo
 * vencido cierra la entrega sin excepción: la única forma de aceptar algo
 * tarde es que el propio docente mueva `cierra_en`.
 *
 * `Actividad.admiteEntrega()` ya no la lee, así que la columna quedaba muerta.
 */
export class QuitarAceptaTarde1757001600000 implements MigrationInterface {
  name = 'QuitarAceptaTarde1757001600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE actividades DROP COLUMN acepta_tarde`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE actividades ADD COLUMN acepta_tarde boolean NOT NULL DEFAULT false`,
    );
  }
}
