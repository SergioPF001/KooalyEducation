import type { MigrationInterface, QueryRunner } from 'typeorm';

/** El circuito que conecta los portales: actividades, entregas y notas. */
export class ActividadesEntregasCalificacion1757000300000 implements MigrationInterface {
  name = 'ActividadesEntregasCalificacion1757000300000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    // ── Actividades ─────────────────────────────────────────
    await q.query(`
      CREATE TABLE actividades (
        id            uuid PRIMARY KEY,
        asignacion_id uuid NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        periodo_id    uuid NOT NULL REFERENCES periodos(id)     ON DELETE RESTRICT,
        unidad_id     uuid,
        tipo          varchar(25)  NOT NULL,
        titulo        varchar(200) NOT NULL,
        consigna      jsonb        NOT NULL DEFAULT '[]'::jsonb,
        puntaje_max   numeric(4,2) NOT NULL DEFAULT 20,
        publicada_en  timestamptz,
        abre_en       timestamptz,
        cierra_en     timestamptz,
        acepta_tarde  boolean NOT NULL DEFAULT false,
        ${auditoria},
        CONSTRAINT ck_actividad_tipo CHECK (tipo IN ('tarea_calificada','tarea_libre','evaluacion','foro')),
        CONSTRAINT ck_actividad_ventana CHECK (cierra_en IS NULL OR abre_en IS NULL OR cierra_en > abre_en),
        CONSTRAINT ck_actividad_puntaje CHECK (puntaje_max > 0 AND puntaje_max <= 20)
      )
    `);

    /* Lo que consulta el alumno es «lo publicado de mis cursos, por fecha de
       cierre». Índice parcial sobre lo publicado: los borradores del docente
       no tienen por qué engordar el índice. */
    await q.query(`
      CREATE INDEX ix_actividad_publicada
        ON actividades (asignacion_id, cierra_en)
        WHERE publicada_en IS NOT NULL AND eliminado_en IS NULL
    `);
    await q.query(
      `CREATE INDEX ix_actividad_periodo ON actividades (periodo_id)`,
    );

    await q.query(`
      CREATE TABLE actividad_criterios (
        id            uuid PRIMARY KEY,
        actividad_id  uuid NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
        criterio_id   uuid REFERENCES criterios(id) ON DELETE SET NULL,
        titulo        varchar(200) NOT NULL,
        descripcion   text,
        peso          numeric(5,2) NOT NULL,
        orden         int NOT NULL DEFAULT 0,
        ${auditoria},
        CONSTRAINT ck_actcrit_peso CHECK (peso >= 0 AND peso <= 100)
      )
    `);
    await q.query(
      `CREATE INDEX ix_actcrit_actividad ON actividad_criterios (actividad_id)`,
    );

    await q.query(`
      CREATE TABLE evaluaciones (
        id                 uuid PRIMARY KEY,
        actividad_id       uuid NOT NULL UNIQUE REFERENCES actividades(id) ON DELETE CASCADE,
        limite_segundos    int,
        intentos_max       int NOT NULL DEFAULT 1,
        mezcla_preguntas   boolean NOT NULL DEFAULT false,
        muestra_respuestas varchar(20) NOT NULL DEFAULT 'al_cerrar',
        ${auditoria},
        CONSTRAINT ck_evaluacion_intentos CHECK (intentos_max >= 1),
        CONSTRAINT ck_evaluacion_muestra CHECK (muestra_respuestas IN ('al_enviar','al_cerrar','nunca'))
      )
    `);

    await q.query(`
      CREATE TABLE preguntas (
        id            uuid PRIMARY KEY,
        evaluacion_id uuid NOT NULL REFERENCES evaluaciones(id) ON DELETE CASCADE,
        orden         int  NOT NULL,
        tipo          varchar(15) NOT NULL,
        enunciado     text NOT NULL,
        ayuda         text,
        multiple      boolean NOT NULL DEFAULT false,
        puntaje       numeric(4,2) NOT NULL DEFAULT 1,
        ${auditoria},
        CONSTRAINT uq_pregunta_orden UNIQUE (evaluacion_id, orden),
        CONSTRAINT ck_pregunta_tipo CHECK (tipo IN ('opcion','texto','archivo'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_pregunta_evaluacion ON preguntas (evaluacion_id)`,
    );

    await q.query(`
      CREATE TABLE opciones (
        id          uuid PRIMARY KEY,
        pregunta_id uuid NOT NULL REFERENCES preguntas(id) ON DELETE CASCADE,
        texto       text NOT NULL,
        es_correcta boolean NOT NULL DEFAULT false,
        orden       int NOT NULL DEFAULT 0,
        ${auditoria}
      )
    `);
    await q.query(`CREATE INDEX ix_opcion_pregunta ON opciones (pregunta_id)`);

    // ── Entregas ────────────────────────────────────────────
    await q.query(`
      CREATE TABLE entregas (
        id           uuid PRIMARY KEY,
        actividad_id uuid NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
        alumno_id    uuid NOT NULL REFERENCES alumnos(id)     ON DELETE CASCADE,
        estado       varchar(20) NOT NULL DEFAULT 'pendiente',
        texto        text,
        entregado_en timestamptz,
        ${auditoria},
        CONSTRAINT uq_entrega UNIQUE (actividad_id, alumno_id),
        CONSTRAINT ck_entrega_estado CHECK (estado IN ('pendiente','entregada','tarde','corregida'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_entrega_actividad ON entregas (actividad_id, estado)`,
    );
    await q.query(`CREATE INDEX ix_entrega_alumno ON entregas (alumno_id)`);

    /* El contador de «por revisar» del docente: índice parcial sobre lo que
       espera corrección, que es una fracción pequeña del total histórico. */
    await q.query(`
      CREATE INDEX ix_entrega_por_revisar
        ON entregas (actividad_id)
        WHERE estado IN ('entregada','tarde') AND eliminado_en IS NULL
    `);

    await q.query(`
      CREATE TABLE entrega_archivos (
        id         uuid PRIMARY KEY,
        entrega_id uuid NOT NULL REFERENCES entregas(id) ON DELETE CASCADE,
        archivo_id uuid NOT NULL,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_entrega_archivo ON entrega_archivos (entrega_id)`,
    );

    await q.query(`
      CREATE TABLE intentos_evaluacion (
        id            uuid PRIMARY KEY,
        evaluacion_id uuid NOT NULL REFERENCES evaluaciones(id) ON DELETE CASCADE,
        alumno_id     uuid NOT NULL REFERENCES alumnos(id)      ON DELETE CASCADE,
        numero        int  NOT NULL,
        iniciado_en   timestamptz NOT NULL,
        enviado_en    timestamptz,
        puntaje       numeric(5,2),
        ${auditoria},
        CONSTRAINT uq_intento UNIQUE (evaluacion_id, alumno_id, numero),
        CONSTRAINT ck_intento_numero CHECK (numero >= 1)
      )
    `);
    await q.query(
      `CREATE INDEX ix_intento_evaluacion ON intentos_evaluacion (evaluacion_id)`,
    );

    await q.query(`
      CREATE TABLE respuestas (
        id           uuid PRIMARY KEY,
        intento_id   uuid NOT NULL REFERENCES intentos_evaluacion(id) ON DELETE CASCADE,
        pregunta_id  uuid NOT NULL REFERENCES preguntas(id)           ON DELETE CASCADE,
        opciones_ids uuid[] NOT NULL DEFAULT '{}',
        texto        text,
        archivo_id   uuid,
        puntaje      numeric(4,2),
        ${auditoria},
        CONSTRAINT uq_respuesta UNIQUE (intento_id, pregunta_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_respuesta_intento ON respuestas (intento_id)`,
    );

    // ── Calificación ────────────────────────────────────────
    await q.query(`
      CREATE TABLE calificaciones (
        id                uuid PRIMARY KEY,
        entrega_id        uuid NOT NULL UNIQUE REFERENCES entregas(id) ON DELETE CASCADE,
        calificado_por    uuid NOT NULL REFERENCES docentes(id) ON DELETE RESTRICT,
        nota              numeric(4,2) NOT NULL,
        retroalimentacion text,
        calificado_en     timestamptz NOT NULL,
        ${auditoria},
        CONSTRAINT ck_calificacion_nota CHECK (nota >= 0 AND nota <= 20)
      )
    `);

    await q.query(`
      CREATE TABLE calificacion_criterios (
        id                    uuid PRIMARY KEY,
        calificacion_id       uuid NOT NULL REFERENCES calificaciones(id)     ON DELETE CASCADE,
        actividad_criterio_id uuid NOT NULL REFERENCES actividad_criterios(id) ON DELETE CASCADE,
        nota                  numeric(4,2) NOT NULL,
        comentario            text,
        ${auditoria},
        CONSTRAINT uq_calif_criterio UNIQUE (calificacion_id, actividad_criterio_id),
        CONSTRAINT ck_calif_criterio_nota CHECK (nota >= 0 AND nota <= 20)
      )
    `);
    await q.query(
      `CREATE INDEX ix_calif_criterio ON calificacion_criterios (calificacion_id)`,
    );

    await q.query(`
      CREATE TABLE notas_periodo (
        id             uuid PRIMARY KEY,
        matricula_id   uuid NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE,
        curso_id       uuid NOT NULL REFERENCES cursos(id)     ON DELETE CASCADE,
        periodo_id     uuid NOT NULL REFERENCES periodos(id)   ON DELETE CASCADE,
        competencia_id uuid REFERENCES competencias(id) ON DELETE CASCADE,
        nota           numeric(4,2) NOT NULL,
        logro          char(2) NOT NULL,
        calculado_en   timestamptz NOT NULL,
        ${auditoria},
        CONSTRAINT ck_nota_periodo_valor CHECK (nota >= 0 AND nota <= 20),
        CONSTRAINT ck_nota_periodo_logro CHECK (logro IN ('AD','A','B','C'))
      )
    `);

    /* `competencia_id` es nulo para el promedio del curso, y en PostgreSQL dos
       NULL no chocan en un único normal: harían falta varias filas de promedio
       para la misma matrícula. `NULLS NOT DISTINCT` lo impide. */
    await q.query(`
      CREATE UNIQUE INDEX uq_nota_periodo
        ON notas_periodo (matricula_id, curso_id, periodo_id, competencia_id)
        NULLS NOT DISTINCT
    `);
    await q.query(
      `CREATE INDEX ix_nota_periodo_matricula ON notas_periodo (matricula_id, periodo_id)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const tabla of [
      'notas_periodo',
      'calificacion_criterios',
      'calificaciones',
      'respuestas',
      'intentos_evaluacion',
      'entrega_archivos',
      'entregas',
      'opciones',
      'preguntas',
      'evaluaciones',
      'actividad_criterios',
      'actividades',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
