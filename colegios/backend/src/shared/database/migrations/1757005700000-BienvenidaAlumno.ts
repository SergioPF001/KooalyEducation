import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BienvenidaAlumno1757005700000 implements MigrationInterface {
  name = 'BienvenidaAlumno1757005700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE alumno_bienvenida (
      usuario_id uuid PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      alumno_id uuid NOT NULL UNIQUE REFERENCES alumnos(id) ON DELETE CASCADE,
      institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
      respuestas jsonb NOT NULL DEFAULT '{}'::jsonb,
      paso smallint NOT NULL DEFAULT 0 CHECK (paso BETWEEN 0 AND 6),
      version smallint NOT NULL DEFAULT 1,
      completado_en timestamptz,
      creado_en timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query('CREATE INDEX idx_bienvenida_institucion ON alumno_bienvenida(institucion_id)');
    await q.query('ALTER TABLE alumno_bienvenida ENABLE ROW LEVEL SECURITY');
    await q.query(`CREATE POLICY aislamiento_colegio ON alumno_bienvenida
      USING (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())
      WITH CHECK (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE alumno_bienvenida');
  }
}
