import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Registra quién presentó el trabajo compartido; la nota sigue siendo individual. */
export class EntregasGrupales1757005100000 implements MigrationInterface {
  name = 'EntregasGrupales1757005100000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE entregas ADD COLUMN presentado_por_alumno_id uuid NULL REFERENCES alumnos(id) ON DELETE SET NULL`);
    await q.query(`CREATE INDEX ix_entrega_presentado_por ON entregas (actividad_id, presentado_por_alumno_id) WHERE presentado_por_alumno_id IS NOT NULL`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX ix_entrega_presentado_por`);
    await q.query(`ALTER TABLE entregas DROP COLUMN presentado_por_alumno_id`);
  }
}
