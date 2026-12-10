import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Asistencia y tesorería. */
export class AsistenciaTesoreria1757000400000 implements MigrationInterface {
  name = 'AsistenciaTesoreria1757000400000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    // ── Asistencia ──────────────────────────────────────────
    await q.query(`
      CREATE TABLE justificaciones (
        id           uuid PRIMARY KEY,
        alumno_id    uuid NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
        desde        date NOT NULL,
        hasta        date NOT NULL,
        motivo       text NOT NULL,
        archivo_id   uuid,
        estado       varchar(15) NOT NULL DEFAULT 'pendiente',
        resuelta_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
        resuelta_en  timestamptz,
        ${auditoria},
        CONSTRAINT ck_justificacion_estado CHECK (estado IN ('pendiente','aprobada','rechazada')),
        CONSTRAINT ck_justificacion_rango  CHECK (hasta >= desde)
      )
    `);
    await q.query(
      `CREATE INDEX ix_justificacion_alumno ON justificaciones (alumno_id)`,
    );

    await q.query(`
      CREATE TABLE asistencias (
        id               uuid PRIMARY KEY,
        sesion_id        uuid NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
        alumno_id        uuid NOT NULL REFERENCES alumnos(id)  ON DELETE CASCADE,
        estado           varchar(15) NOT NULL,
        hora_entrada     time,
        hora_salida      time,
        justificacion_id uuid REFERENCES justificaciones(id) ON DELETE SET NULL,
        observacion      varchar(300),
        ${auditoria},
        CONSTRAINT uq_asistencia UNIQUE (sesion_id, alumno_id),
        CONSTRAINT ck_asistencia_estado CHECK (estado IN ('asistio','tardanza','falta','justificado'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_asistencia_alumno ON asistencias (alumno_id)`,
    );
    /* El porcentaje del reporte se calcula por alumno y rango de fechas, así
       que la sesión se une por fecha: este índice es el que sostiene esa consulta. */
    await q.query(
      `CREATE INDEX ix_asistencia_sesion ON asistencias (sesion_id, estado)`,
    );

    // ── Tesorería ───────────────────────────────────────────
    await q.query(`
      CREATE TABLE conceptos_cobrables (
        id            uuid PRIMARY KEY,
        nombre        varchar(120) NOT NULL,
        periodicidad  varchar(15)  NOT NULL,
        monto_base    numeric(12,2) NOT NULL,
        moneda        char(3) NOT NULL DEFAULT 'PEN',
        vigente_desde date NOT NULL,
        vigente_hasta date,
        ${auditoria},
        CONSTRAINT ck_concepto_monto CHECK (monto_base >= 0),
        CONSTRAINT ck_concepto_periodicidad CHECK (periodicidad IN ('mensual','anual','unica')),
        CONSTRAINT ck_concepto_vigencia CHECK (vigente_hasta IS NULL OR vigente_hasta >= vigente_desde)
      )
    `);

    await q.query(`
      CREATE TABLE becas (
        id            uuid PRIMARY KEY,
        nombre        varchar(120) NOT NULL UNIQUE,
        descuento_pct numeric(5,2) NOT NULL,
        descripcion   varchar(300),
        ${auditoria},
        CONSTRAINT ck_beca_descuento CHECK (descuento_pct >= 0 AND descuento_pct <= 100)
      )
    `);

    await q.query(`
      CREATE TABLE becas_asignadas (
        id           uuid PRIMARY KEY,
        matricula_id uuid NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE,
        beca_id      uuid NOT NULL REFERENCES becas(id)      ON DELETE RESTRICT,
        desde        date NOT NULL,
        hasta        date,
        resolucion   varchar(120),
        ${auditoria},
        CONSTRAINT ck_beca_asignada_vigencia CHECK (hasta IS NULL OR hasta >= desde)
      )
    `);
    await q.query(
      `CREATE INDEX ix_beca_asignada_matricula ON becas_asignadas (matricula_id)`,
    );

    await q.query(`
      CREATE TABLE cargos (
        id           uuid PRIMARY KEY,
        matricula_id uuid NOT NULL REFERENCES matriculas(id)          ON DELETE CASCADE,
        concepto_id  uuid NOT NULL REFERENCES conceptos_cobrables(id) ON DELETE RESTRICT,
        periodo_mes  date,
        monto        numeric(12,2) NOT NULL,
        descuento    numeric(12,2) NOT NULL DEFAULT 0,
        monto_neto   numeric(12,2) NOT NULL,
        moneda       char(3) NOT NULL DEFAULT 'PEN',
        vence_en     date NOT NULL,
        estado       varchar(15) NOT NULL DEFAULT 'pendiente',
        ${auditoria},
        CONSTRAINT ck_cargo_montos CHECK (monto >= 0 AND descuento >= 0 AND monto_neto >= 0),
        CONSTRAINT ck_cargo_estado CHECK (estado IN ('pendiente','parcial','pagado','vencido','anulado'))
      )
    `);

    /* Un cargo por matrícula, concepto y mes. Es lo que impide que el proceso
       mensual, si se dispara dos veces, cobre la pensión dos veces. */
    await q.query(`
      CREATE UNIQUE INDEX uq_cargo
        ON cargos (matricula_id, concepto_id, periodo_mes)
        NULLS NOT DISTINCT
        WHERE eliminado_en IS NULL
    `);
    await q.query(
      `CREATE INDEX ix_cargo_vencimiento ON cargos (matricula_id, vence_en)`,
    );
    /* La consulta de deuda del apoderado solo mira lo no saldado. */
    await q.query(`
      CREATE INDEX ix_cargo_pendiente
        ON cargos (matricula_id, vence_en)
        WHERE estado IN ('pendiente','parcial','vencido') AND eliminado_en IS NULL
    `);

    await q.query(`
      CREATE TABLE medios_pago (
        id     uuid PRIMARY KEY,
        codigo varchar(30) NOT NULL UNIQUE,
        nombre varchar(60) NOT NULL,
        ${auditoria}
      )
    `);

    await q.query(`
      CREATE TABLE pagos (
        id              uuid PRIMARY KEY,
        matricula_id    uuid NOT NULL REFERENCES matriculas(id)  ON DELETE RESTRICT,
        monto           numeric(12,2) NOT NULL,
        moneda          char(3) NOT NULL DEFAULT 'PEN',
        medio_pago_id   uuid NOT NULL REFERENCES medios_pago(id) ON DELETE RESTRICT,
        referencia      varchar(60),
        pagado_en       timestamptz NOT NULL,
        registrado_por  uuid REFERENCES usuarios(id) ON DELETE SET NULL,
        estado          varchar(15) NOT NULL DEFAULT 'confirmado',
        idempotency_key varchar(100) UNIQUE,
        ${auditoria},
        CONSTRAINT ck_pago_monto  CHECK (monto > 0),
        CONSTRAINT ck_pago_estado CHECK (estado IN ('confirmado','anulado'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_pago_matricula ON pagos (matricula_id, pagado_en DESC)`,
    );

    await q.query(`
      CREATE TABLE pago_aplicaciones (
        id       uuid PRIMARY KEY,
        pago_id  uuid NOT NULL REFERENCES pagos(id)  ON DELETE CASCADE,
        cargo_id uuid NOT NULL REFERENCES cargos(id) ON DELETE RESTRICT,
        monto    numeric(12,2) NOT NULL,
        ${auditoria},
        CONSTRAINT uq_pago_cargo UNIQUE (pago_id, cargo_id),
        CONSTRAINT ck_aplicacion_monto CHECK (monto > 0)
      )
    `);
    await q.query(
      `CREATE INDEX ix_aplicacion_pago ON pago_aplicaciones (pago_id)`,
    );
    await q.query(
      `CREATE INDEX ix_aplicacion_cargo ON pago_aplicaciones (cargo_id)`,
    );

    /* La suma aplicada a un cargo no puede superar su neto.
       Va como disparador y no como CHECK porque la restricción abarca varias
       filas de otra tabla, que es justo lo que un CHECK no puede mirar. Sin
       esto, dos cajeros cobrando a la vez el mismo cargo dejarían un saldo
       negativo que nadie detecta hasta el cierre de mes. */
    await q.query(`
      CREATE OR REPLACE FUNCTION fn_valida_aplicacion_pago() RETURNS trigger AS $$
      DECLARE
        total_aplicado numeric(12,2);
        neto           numeric(12,2);
      BEGIN
        SELECT monto_neto INTO neto FROM cargos WHERE id = NEW.cargo_id FOR UPDATE;

        SELECT COALESCE(SUM(monto), 0) INTO total_aplicado
          FROM pago_aplicaciones
         WHERE cargo_id = NEW.cargo_id
           AND eliminado_en IS NULL
           AND id <> NEW.id;

        IF total_aplicado + NEW.monto > neto THEN
          RAISE EXCEPTION 'La suma aplicada (%) supera el neto del cargo (%)',
            total_aplicado + NEW.monto, neto
            USING ERRCODE = '23514';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await q.query(`
      CREATE TRIGGER tg_valida_aplicacion_pago
        BEFORE INSERT OR UPDATE ON pago_aplicaciones
        FOR EACH ROW EXECUTE FUNCTION fn_valida_aplicacion_pago()
    `);

    await q.query(`
      CREATE TABLE comprobantes (
        id         uuid PRIMARY KEY,
        pago_id    uuid NOT NULL REFERENCES pagos(id) ON DELETE CASCADE,
        tipo       varchar(15) NOT NULL,
        serie      varchar(10) NOT NULL,
        numero     int NOT NULL,
        emitido_en timestamptz NOT NULL,
        archivo_id uuid,
        ${auditoria},
        CONSTRAINT uq_comprobante UNIQUE (serie, numero),
        CONSTRAINT ck_comprobante_tipo CHECK (tipo IN ('boleta','factura'))
      )
    `);
    await q.query(`CREATE INDEX ix_comprobante_pago ON comprobantes (pago_id)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DROP TRIGGER IF EXISTS tg_valida_aplicacion_pago ON pago_aplicaciones`,
    );
    await q.query(`DROP FUNCTION IF EXISTS fn_valida_aplicacion_pago()`);

    for (const tabla of [
      'comprobantes',
      'pago_aplicaciones',
      'pagos',
      'medios_pago',
      'cargos',
      'becas_asignadas',
      'becas',
      'conceptos_cobrables',
      'asistencias',
      'justificaciones',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
