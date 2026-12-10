import type { MigrationInterface, QueryRunner } from 'typeorm';

/** La jornada en portería existe aunque ese día no haya sesiones de clase. */
export class AsistenciaInstitucional1757006100000 implements MigrationInterface {
  name = 'AsistenciaInstitucional1757006100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE instituciones
      ADD COLUMN hora_entrada time,
      ADD COLUMN hora_salida time,
      ADD CONSTRAINT ck_horario_asistencia CHECK (
        (hora_entrada IS NULL AND hora_salida IS NULL) OR
        (hora_entrada IS NOT NULL AND hora_salida IS NOT NULL AND hora_salida > hora_entrada)
      )`);
    await q.query(`CREATE TABLE asistencias_institucionales (
      institucion_id uuid NOT NULL REFERENCES instituciones(id),
      alumno_id uuid NOT NULL REFERENCES alumnos(id),
      aula_id uuid NOT NULL REFERENCES aulas(id),
      fecha date NOT NULL,
      entrada_en timestamptz NOT NULL,
      salida_en timestamptz,
      zona_horaria varchar(40) NOT NULL,
      hora_entrada_prevista time NOT NULL,
      hora_salida_prevista time NOT NULL,
      estado varchar(12) NOT NULL CHECK (estado IN ('asistio', 'tardanza')),
      entrada_por uuid NOT NULL REFERENCES usuarios(id),
      salida_por uuid REFERENCES usuarios(id),
      PRIMARY KEY (institucion_id, alumno_id, fecha),
      CHECK (salida_en IS NULL OR salida_en >= entrada_en)
    )`);
    await q.query('CREATE INDEX ix_asistencia_institucional_aula ON asistencias_institucionales(aula_id, fecha)');
    await q.query('ALTER TABLE asistencias_institucionales ENABLE ROW LEVEL SECURITY');
    await q.query(`CREATE POLICY aislamiento_colegio ON asistencias_institucionales
      USING (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())
      WITH CHECK (kooaly_institucion() IS NULL OR institucion_id = kooaly_institucion())`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE asistencias_institucionales');
    await q.query('ALTER TABLE instituciones DROP CONSTRAINT ck_horario_asistencia, DROP COLUMN hora_entrada, DROP COLUMN hora_salida');
  }
}
