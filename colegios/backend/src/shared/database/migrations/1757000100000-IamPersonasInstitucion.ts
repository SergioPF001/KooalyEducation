import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Identidad, personas y calendario escolar.
 *
 * Las columnas de auditoría se repiten en cada tabla en vez de heredarse: en
 * PostgreSQL la herencia de tablas trae más problemas que ventajas —los índices
 * y las claves foráneas no se heredan— y el ahorro no compensa.
 */
export class IamPersonasInstitucion1757000100000 implements MigrationInterface {
  name = 'IamPersonasInstitucion1757000100000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    // ── Institución y calendario ────────────────────────────
    await q.query(`
      CREATE TABLE instituciones (
        id             uuid PRIMARY KEY,
        nombre         varchar(160) NOT NULL,
        codigo_modular varchar(20),
        ruc            varchar(11),
        zona_horaria   varchar(40) NOT NULL DEFAULT 'America/Lima',
        moneda         char(3)     NOT NULL DEFAULT 'PEN',
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE sedes (
        id             uuid PRIMARY KEY,
        institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
        nombre         varchar(120) NOT NULL,
        direccion      varchar(200),
        ${auditoria}
      )
    `);
    await q.query(`CREATE INDEX ix_sede_institucion ON sedes (institucion_id)`);

    await q.query(`
      CREATE TABLE niveles (
        id     uuid PRIMARY KEY,
        codigo varchar(20) NOT NULL UNIQUE,
        nombre varchar(40) NOT NULL,
        orden  int         NOT NULL,
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE grados (
        id       uuid PRIMARY KEY,
        nivel_id uuid NOT NULL REFERENCES niveles(id) ON DELETE RESTRICT,
        numero   int  NOT NULL,
        nombre   varchar(60) NOT NULL,
        ${auditoria},
        CONSTRAINT uq_grado_por_nivel UNIQUE (nivel_id, numero),
        CONSTRAINT ck_grado_numero CHECK (numero BETWEEN 1 AND 6)
      )
    `);

    await q.query(`
      CREATE TABLE anios_lectivos (
        id             uuid PRIMARY KEY,
        institucion_id uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
        anio           int  NOT NULL,
        inicia_en      date NOT NULL,
        termina_en     date NOT NULL,
        estado         varchar(20) NOT NULL DEFAULT 'planificado',
        ${auditoria},
        CONSTRAINT uq_anio_por_institucion UNIQUE (institucion_id, anio),
        CONSTRAINT ck_anio_fechas  CHECK (termina_en > inicia_en),
        CONSTRAINT ck_anio_estado  CHECK (estado IN ('planificado','activo','cerrado'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_anio_institucion ON anios_lectivos (institucion_id)`,
    );

    /* Un solo año activo por institución. Si hubiera dos, «el año en curso»
       dejaría de tener respuesta y media aplicación depende de esa pregunta. */
    await q.query(`
      CREATE UNIQUE INDEX uq_un_anio_activo
        ON anios_lectivos (institucion_id)
        WHERE estado = 'activo' AND eliminado_en IS NULL
    `);

    await q.query(`
      CREATE TABLE periodos (
        id              uuid PRIMARY KEY,
        anio_lectivo_id uuid NOT NULL REFERENCES anios_lectivos(id) ON DELETE CASCADE,
        numero          int  NOT NULL,
        nombre          varchar(40) NOT NULL,
        inicia_en       date NOT NULL,
        termina_en      date NOT NULL,
        cerrado_en      timestamptz,
        ${auditoria},
        CONSTRAINT uq_periodo_por_anio UNIQUE (anio_lectivo_id, numero),
        CONSTRAINT ck_periodo_numero CHECK (numero BETWEEN 1 AND 4),
        CONSTRAINT ck_periodo_fechas CHECK (termina_en > inicia_en)
      )
    `);

    /* Dos bimestres del mismo año no pueden solaparse: una entrega caería en
       dos periodos y contaría dos veces en el consolidado. */
    await q.query(`
      ALTER TABLE periodos ADD CONSTRAINT ex_periodos_sin_solape
        EXCLUDE USING gist (
          anio_lectivo_id WITH =,
          daterange(inicia_en, termina_en, '[]') WITH &&
        )
        WHERE (eliminado_en IS NULL)
    `);

    // ── Identidad ───────────────────────────────────────────
    await q.query(`
      CREATE TABLE usuarios (
        id                       uuid PRIMARY KEY,
        institucion_id           uuid   NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
        email                    citext NOT NULL,
        hash_contrasena          varchar(255) NOT NULL,
        nombres                  varchar(120) NOT NULL,
        apellidos                varchar(120) NOT NULL,
        doc_tipo                 varchar(12),
        doc_numero               varchar(20),
        telefono                 varchar(30),
        avatar_url               text,
        estado                   varchar(20) NOT NULL DEFAULT 'activo',
        ultimo_acceso_en         timestamptz,
        debe_cambiar_contrasena  boolean NOT NULL DEFAULT false,
        ${auditoria},
        CONSTRAINT ck_usuario_estado CHECK (estado IN ('activo','suspendido','egresado'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_usuario_institucion ON usuarios (institucion_id)`,
    );

    /* Único parcial: una baja libera el correo para volver a usarse. Con un
       único normal, dar de baja y volver a dar de alta al mismo apoderado
       fallaría. */
    await q.query(`
      CREATE UNIQUE INDEX uq_usuario_email
        ON usuarios (institucion_id, email)
        WHERE eliminado_en IS NULL
    `);
    await q.query(`
      CREATE UNIQUE INDEX uq_usuario_documento
        ON usuarios (institucion_id, doc_tipo, doc_numero)
        WHERE eliminado_en IS NULL AND doc_numero IS NOT NULL
    `);
    /* Búsqueda por nombre parcial en las nóminas de los cuatro portales. */
    await q.query(`
      CREATE INDEX ix_usuario_nombre_trgm
        ON usuarios USING gin ((nombres || ' ' || apellidos) gin_trgm_ops)
    `);

    await q.query(`
      CREATE TABLE roles (
        id          uuid PRIMARY KEY,
        codigo      varchar(30) NOT NULL UNIQUE,
        nombre      varchar(60) NOT NULL,
        descripcion varchar(200),
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE permisos (
        id          uuid PRIMARY KEY,
        recurso     varchar(40) NOT NULL,
        accion      varchar(40) NOT NULL,
        descripcion varchar(200),
        ${auditoria},
        CONSTRAINT uq_permiso UNIQUE (recurso, accion)
      )
    `);

    await q.query(`
      CREATE TABLE rol_permisos (
        id         uuid PRIMARY KEY,
        rol_id     uuid NOT NULL REFERENCES roles(id)    ON DELETE CASCADE,
        permiso_id uuid NOT NULL REFERENCES permisos(id) ON DELETE CASCADE,
        ${auditoria},
        CONSTRAINT uq_rol_permiso UNIQUE (rol_id, permiso_id)
      )
    `);
    await q.query(`CREATE INDEX ix_rol_permiso_rol ON rol_permisos (rol_id)`);

    await q.query(`
      CREATE TABLE usuario_roles (
        id              uuid NOT NULL PRIMARY KEY,
        usuario_id      uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        rol_id          uuid NOT NULL REFERENCES roles(id)    ON DELETE RESTRICT,
        anio_lectivo_id uuid REFERENCES anios_lectivos(id)    ON DELETE CASCADE,
        desde           date NOT NULL,
        hasta           date,
        ${auditoria},
        CONSTRAINT ck_usuario_rol_vigencia CHECK (hasta IS NULL OR hasta >= desde)
      )
    `);
    await q.query(
      `CREATE INDEX ix_usuario_rol_usuario ON usuario_roles (usuario_id)`,
    );

    await q.query(`
      CREATE TABLE sesiones_acceso (
        id                 uuid PRIMARY KEY,
        usuario_id         uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        familia_id         uuid NOT NULL,
        token_hash         varchar(255) NOT NULL UNIQUE,
        expira_en          timestamptz NOT NULL,
        revocado_en        timestamptz,
        motivo_revocacion  varchar(40),
        ip                 varchar(60),
        agente             varchar(300),
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_sesion_usuario ON sesiones_acceso (usuario_id)`,
    );
    await q.query(
      `CREATE INDEX ix_sesion_familia ON sesiones_acceso (familia_id)`,
    );
    /* El barrido de sesiones caducadas solo mira las vivas. */
    await q.query(`
      CREATE INDEX ix_sesion_vigentes
        ON sesiones_acceso (expira_en)
        WHERE revocado_en IS NULL
    `);

    // ── Personas ────────────────────────────────────────────
    await q.query(`
      CREATE TABLE alumnos (
        id                   uuid PRIMARY KEY,
        usuario_id           uuid NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
        codigo               varchar(30) NOT NULL UNIQUE,
        fecha_nacimiento     date,
        sexo                 char(1),
        observaciones_salud  text,
        ${auditoria},
        CONSTRAINT ck_alumno_sexo CHECK (sexo IS NULL OR sexo IN ('M','F'))
      )
    `);

    await q.query(`
      CREATE TABLE docentes (
        id           uuid PRIMARY KEY,
        usuario_id   uuid NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
        codigo       varchar(30) NOT NULL UNIQUE,
        especialidad varchar(120),
        condicion    varchar(20),
        ingreso_en   date,
        ${auditoria},
        CONSTRAINT ck_docente_condicion CHECK (condicion IS NULL OR condicion IN ('nombrado','contratado'))
      )
    `);

    await q.query(`
      CREATE TABLE apoderados (
        id         uuid PRIMARY KEY,
        usuario_id uuid NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
        codigo     varchar(30) NOT NULL UNIQUE,
        ocupacion  varchar(120),
        direccion  varchar(200),
        distrito   varchar(80),
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE apoderado_alumno (
        id                 uuid PRIMARY KEY,
        apoderado_id       uuid NOT NULL REFERENCES apoderados(id) ON DELETE CASCADE,
        alumno_id          uuid NOT NULL REFERENCES alumnos(id)    ON DELETE CASCADE,
        parentesco         varchar(20) NOT NULL,
        es_principal       boolean NOT NULL DEFAULT false,
        autorizado_recoger boolean NOT NULL DEFAULT true,
        desde              date NOT NULL,
        hasta              date,
        ${auditoria},
        CONSTRAINT uq_apoderado_alumno UNIQUE (apoderado_id, alumno_id),
        CONSTRAINT ck_vinculo_parentesco CHECK (parentesco IN ('madre','padre','tutor','otro')),
        CONSTRAINT ck_vinculo_vigencia CHECK (hasta IS NULL OR hasta >= desde)
      )
    `);
    await q.query(
      `CREATE INDEX ix_vinculo_alumno ON apoderado_alumno (alumno_id)`,
    );
    await q.query(
      `CREATE INDEX ix_vinculo_apoderado ON apoderado_alumno (apoderado_id)`,
    );

    /* Un solo apoderado principal por alumno: es quien recibe los avisos
       críticos, y «el principal» tiene que tener una única respuesta. */
    await q.query(`
      CREATE UNIQUE INDEX uq_apoderado_principal
        ON apoderado_alumno (alumno_id)
        WHERE es_principal AND hasta IS NULL AND eliminado_en IS NULL
    `);
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const tabla of [
      'apoderado_alumno',
      'apoderados',
      'docentes',
      'alumnos',
      'sesiones_acceso',
      'usuario_roles',
      'rol_permisos',
      'permisos',
      'roles',
      'usuarios',
      'periodos',
      'anios_lectivos',
      'grados',
      'niveles',
      'sedes',
      'instituciones',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
