import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Las tareas no calificadas sí admiten entregas, pero no participan de la
 * libreta. Por eso su escala correcta es cero; antes compartían por error la
 * restricción de las actividades calificadas y el alta fallaba en PostgreSQL.
 */
export class PuntajeTareaLibre1757003600000 implements MigrationInterface {
  name = 'PuntajeTareaLibre1757003600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE actividades DROP CONSTRAINT IF EXISTS ck_actividad_puntaje`,
    );
    await q.query(
      `UPDATE actividades SET puntaje_max = 0 WHERE tipo = 'tarea_libre'`,
    );
    await q.query(`
      ALTER TABLE actividades
        ADD CONSTRAINT ck_actividad_puntaje CHECK (
          (tipo = 'tarea_libre' AND puntaje_max = 0)
          OR (tipo <> 'tarea_libre' AND puntaje_max > 0 AND puntaje_max <= 20)
        )
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `UPDATE actividades SET puntaje_max = 20 WHERE tipo = 'tarea_libre' AND puntaje_max = 0`,
    );
    await q.query(
      `ALTER TABLE actividades DROP CONSTRAINT IF EXISTS ck_actividad_puntaje`,
    );
    await q.query(`
      ALTER TABLE actividades
        ADD CONSTRAINT ck_actividad_puntaje CHECK (puntaje_max > 0 AND puntaje_max <= 20)
    `);
  }
}
