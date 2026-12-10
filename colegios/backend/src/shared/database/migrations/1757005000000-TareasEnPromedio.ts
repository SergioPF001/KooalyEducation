import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Si las tareas calificadas cuentan para el promedio del curso.
 *
 * Es una decisión del docente por curso y sección: por omisión no cuentan —el
 * promedio sale solo de los criterios de las competencias, como hasta ahora—
 * y las notas de las tareas se ven en la tabla como referencia. Al activarlo,
 * cada tarea calificada pesa en el promedio como un criterio más.
 */
export class TareasEnPromedio1757005000000 implements MigrationInterface {
  name = 'TareasEnPromedio1757005000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE asignaciones
         ADD COLUMN tareas_en_promedio boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE asignaciones DROP COLUMN tareas_en_promedio`);
  }
}
