import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Estructura académica: aulas y matrícula, plan de estudios y programación. */
export class MatriculaCurriculoProgramacion1757000200000 implements MigrationInterface {
  name = 'MatriculaCurriculoProgramacion1757000200000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    /* PostgreSQL trae rangos para fecha y marca de tiempo, pero no para `time`,
       y el horario semanal se expresa en horas sueltas sin fecha. Se define el
       tipo aquí para poder usar `EXCLUDE` contra el solape de franjas.

       `CREATE TYPE` no admite `IF NOT EXISTS`, de ahí el bloque condicional:
       una migración tiene que poder aplicarse sobre una base que ya lo tenga. */
    await q.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'timerange') THEN
          CREATE TYPE timerange AS RANGE (subtype = time);
        END IF;
      END
      $$
    `);

    // ── Matrícula ───────────────────────────────────────────
    await q.query(`
      CREATE TABLE aulas (
        id               uuid PRIMARY KEY,
        anio_lectivo_id  uuid NOT NULL REFERENCES anios_lectivos(id) ON DELETE CASCADE,
        grado_id         uuid NOT NULL REFERENCES grados(id)         ON DELETE RESTRICT,
        letra            varchar(2)  NOT NULL,
        turno            varchar(10) NOT NULL,
        cupo             int         NOT NULL,
        tutor_docente_id uuid REFERENCES docentes(id) ON DELETE SET NULL,
        ${auditoria},
        CONSTRAINT uq_aula UNIQUE (anio_lectivo_id, grado_id, letra),
        CONSTRAINT ck_aula_cupo  CHECK (cupo > 0),
        CONSTRAINT ck_aula_turno CHECK (turno IN ('mañana','tarde'))
      )
    `);
    await q.query(`CREATE INDEX ix_aula_anio ON aulas (anio_lectivo_id)`);

    await q.query(`
      CREATE TABLE matriculas (
        id              uuid PRIMARY KEY,
        alumno_id       uuid NOT NULL REFERENCES alumnos(id)        ON DELETE RESTRICT,
        aula_id         uuid NOT NULL REFERENCES aulas(id)          ON DELETE RESTRICT,
        anio_lectivo_id uuid NOT NULL REFERENCES anios_lectivos(id) ON DELETE CASCADE,
        codigo          varchar(30) NOT NULL UNIQUE,
        estado          varchar(20) NOT NULL DEFAULT 'activa',
        matriculado_en  date NOT NULL,
        retirado_en     date,
        ${auditoria},
        CONSTRAINT ck_matricula_estado CHECK (estado IN ('activa','trasladada','retirada'))
      )
    `);
    await q.query(`CREATE INDEX ix_matricula_aula ON matriculas (aula_id)`);
    await q.query(`CREATE INDEX ix_matricula_alumno ON matriculas (alumno_id)`);

    /* Una sola matrícula activa por alumno y año. Un traslado cierra la
       anterior antes de abrir la nueva; sin esto, un error de captura deja al
       alumno en dos secciones y sus notas se parten en dos. */
    await q.query(`
      CREATE UNIQUE INDEX uq_matricula_activa
        ON matriculas (alumno_id, anio_lectivo_id)
        WHERE estado = 'activa' AND eliminado_en IS NULL
    `);

    // ── Currículo ───────────────────────────────────────────
    await q.query(`
      CREATE TABLE areas (
        id           uuid PRIMARY KEY,
        nombre       varchar(80) NOT NULL UNIQUE,
        codigo_color varchar(30),
        orden        int NOT NULL DEFAULT 0,
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE cursos (
        id              uuid PRIMARY KEY,
        area_id         uuid NOT NULL REFERENCES areas(id)  ON DELETE RESTRICT,
        grado_id        uuid NOT NULL REFERENCES grados(id) ON DELETE RESTRICT,
        codigo          varchar(30)  NOT NULL UNIQUE,
        nombre          varchar(120) NOT NULL,
        horas_semanales int NOT NULL DEFAULT 2,
        ${auditoria},
        CONSTRAINT ck_curso_horas CHECK (horas_semanales > 0)
      )
    `);
    await q.query(`CREATE INDEX ix_curso_area ON cursos (area_id)`);
    await q.query(`CREATE INDEX ix_curso_grado ON cursos (grado_id)`);

    await q.query(`
      CREATE TABLE competencias (
        id          uuid PRIMARY KEY,
        curso_id    uuid NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
        codigo      varchar(30) NOT NULL,
        descripcion text NOT NULL,
        orden       int NOT NULL DEFAULT 0,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_competencia_curso ON competencias (curso_id)`,
    );

    await q.query(`
      CREATE TABLE criterios (
        id             uuid PRIMARY KEY,
        competencia_id uuid NOT NULL REFERENCES competencias(id) ON DELETE CASCADE,
        descripcion    text NOT NULL,
        peso           numeric(5,2) NOT NULL DEFAULT 0,
        orden          int NOT NULL DEFAULT 0,
        ${auditoria},
        CONSTRAINT ck_criterio_peso CHECK (peso >= 0 AND peso <= 100)
      )
    `);
    await q.query(
      `CREATE INDEX ix_criterio_competencia ON criterios (competencia_id)`,
    );

    // ── Programación ────────────────────────────────────────
    await q.query(`
      CREATE TABLE asignaciones (
        id              uuid PRIMARY KEY,
        curso_id        uuid NOT NULL REFERENCES cursos(id)         ON DELETE RESTRICT,
        aula_id         uuid NOT NULL REFERENCES aulas(id)          ON DELETE CASCADE,
        docente_id      uuid NOT NULL REFERENCES docentes(id)       ON DELETE RESTRICT,
        anio_lectivo_id uuid NOT NULL REFERENCES anios_lectivos(id) ON DELETE CASCADE,
        ${auditoria},
        CONSTRAINT uq_asignacion UNIQUE (curso_id, aula_id, anio_lectivo_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_asignacion_docente ON asignaciones (docente_id)`,
    );
    await q.query(`CREATE INDEX ix_asignacion_aula ON asignaciones (aula_id)`);

    await q.query(`
      CREATE TABLE bloques_horario (
        id             uuid PRIMARY KEY,
        asignacion_id  uuid REFERENCES asignaciones(id) ON DELETE CASCADE,
        aula_id        uuid NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
        docente_id     uuid REFERENCES docentes(id) ON DELETE CASCADE,
        dia_semana     int  NOT NULL,
        hora_inicio    time NOT NULL,
        hora_fin       time NOT NULL,
        tipo           varchar(15) NOT NULL DEFAULT 'clase',
        ambiente       varchar(40),
        ${auditoria},
        CONSTRAINT ck_bloque_horas CHECK (hora_fin > hora_inicio),
        CONSTRAINT ck_bloque_dia   CHECK (dia_semana BETWEEN 1 AND 5),
        CONSTRAINT ck_bloque_tipo  CHECK (tipo IN ('clase','receso','almuerzo'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_bloque_asignacion ON bloques_horario (asignacion_id)`,
    );
    await q.query(`CREATE INDEX ix_bloque_aula ON bloques_horario (aula_id)`);

    /* Un docente no puede estar en dos sitios a la vez. Esto es lo que hace
       imposible el cruce de horario desde cualquier ruta: aunque alguien
       escriba un caso de uso nuevo y olvide comprobarlo, la base lo rechaza. */
    await q.query(`
      ALTER TABLE bloques_horario ADD CONSTRAINT ex_docente_sin_cruce
        EXCLUDE USING gist (
          docente_id  WITH =,
          dia_semana  WITH =,
          timerange(hora_inicio, hora_fin, '[)') WITH &&
        )
        WHERE (eliminado_en IS NULL AND docente_id IS NOT NULL AND tipo = 'clase')
    `);

    /* Y un ambiente no puede ocuparse dos veces en la misma franja. */
    await q.query(`
      ALTER TABLE bloques_horario ADD CONSTRAINT ex_ambiente_sin_cruce
        EXCLUDE USING gist (
          ambiente    WITH =,
          dia_semana  WITH =,
          timerange(hora_inicio, hora_fin, '[)') WITH &&
        )
        WHERE (eliminado_en IS NULL AND ambiente IS NOT NULL AND tipo = 'clase')
    `);

    await q.query(`
      CREATE TABLE sesiones (
        id                uuid PRIMARY KEY,
        asignacion_id     uuid NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        bloque_horario_id uuid REFERENCES bloques_horario(id) ON DELETE SET NULL,
        fecha             date NOT NULL,
        tema              varchar(200),
        estado            varchar(20) NOT NULL DEFAULT 'programada',
        ${auditoria},
        CONSTRAINT uq_sesion UNIQUE (asignacion_id, fecha, bloque_horario_id),
        CONSTRAINT ck_sesion_estado CHECK (estado IN ('programada','dictada','suspendida'))
      )
    `);
    await q.query(`CREATE INDEX ix_sesion_fecha ON sesiones (fecha)`);
    await q.query(
      `CREATE INDEX ix_sesion_asignacion ON sesiones (asignacion_id, fecha DESC)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const tabla of [
      'sesiones',
      'bloques_horario',
      'asignaciones',
      'criterios',
      'competencias',
      'cursos',
      'areas',
      'matriculas',
      'aulas',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
