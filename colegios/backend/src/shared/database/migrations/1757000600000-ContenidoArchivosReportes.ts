import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Temario, archivos y las vistas que alimentan los tableros. */
export class ContenidoArchivosReportes1757000600000 implements MigrationInterface {
  name = 'ContenidoArchivosReportes1757000600000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    // ── Contenido ───────────────────────────────────────────
    await q.query(`
      CREATE TABLE unidades (
        id            uuid PRIMARY KEY,
        asignacion_id uuid NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        numero        int  NOT NULL,
        titulo        varchar(200) NOT NULL,
        ${auditoria},
        CONSTRAINT uq_unidad UNIQUE (asignacion_id, numero)
      )
    `);
    await q.query(
      `CREATE INDEX ix_unidad_asignacion ON unidades (asignacion_id)`,
    );

    await q.query(`
      CREATE TABLE lecciones (
        id           uuid PRIMARY KEY,
        unidad_id    uuid NOT NULL REFERENCES unidades(id) ON DELETE CASCADE,
        orden        int  NOT NULL,
        titulo       varchar(200) NOT NULL,
        publicada_en timestamptz,
        ${auditoria},
        CONSTRAINT uq_leccion_orden UNIQUE (unidad_id, orden)
      )
    `);
    await q.query(`CREATE INDEX ix_leccion_unidad ON lecciones (unidad_id)`);

    await q.query(`
      CREATE TABLE bloques_contenido (
        id         uuid PRIMARY KEY,
        leccion_id uuid NOT NULL REFERENCES lecciones(id) ON DELETE CASCADE,
        orden      int  NOT NULL DEFAULT 0,
        tipo       varchar(15) NOT NULL,
        contenido  jsonb NOT NULL,
        ${auditoria},
        CONSTRAINT ck_bloque_contenido_tipo
          CHECK (tipo IN ('texto','video','podcast','imagen','archivo','enlace'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_bloque_leccion ON bloques_contenido (leccion_id, orden)`,
    );

    await q.query(`
      CREATE TABLE leccion_progreso (
        id            uuid PRIMARY KEY,
        leccion_id    uuid NOT NULL REFERENCES lecciones(id) ON DELETE CASCADE,
        alumno_id     uuid NOT NULL REFERENCES alumnos(id)   ON DELETE CASCADE,
        estado        varchar(15) NOT NULL DEFAULT 'pendiente',
        completada_en timestamptz,
        ${auditoria},
        CONSTRAINT uq_progreso UNIQUE (leccion_id, alumno_id),
        CONSTRAINT ck_progreso_estado CHECK (estado IN ('pendiente','actual','completada'))
      )
    `);
    await q.query(
      `CREATE INDEX ix_progreso_alumno ON leccion_progreso (alumno_id)`,
    );

    // ── Archivos ────────────────────────────────────────────
    await q.query(`
      CREATE TABLE archivos (
        id              uuid PRIMARY KEY,
        bucket          varchar(60)  NOT NULL,
        clave           varchar(300) NOT NULL,
        nombre_original varchar(260) NOT NULL,
        mime            varchar(120) NOT NULL,
        bytes           bigint NOT NULL,
        checksum        varchar(64),
        subido_por      uuid REFERENCES usuarios(id) ON DELETE SET NULL,
        estado_analisis varchar(15) NOT NULL DEFAULT 'pendiente',
        ${auditoria},
        CONSTRAINT uq_archivo_ubicacion UNIQUE (bucket, clave),
        CONSTRAINT ck_archivo_analisis CHECK (estado_analisis IN ('pendiente','limpio','infectado')),
        CONSTRAINT ck_archivo_bytes CHECK (bytes >= 0)
      )
    `);
    await q.query(`CREATE INDEX ix_archivo_checksum ON archivos (checksum)`);

    // ── Reportes: vistas materializadas ─────────────────────
    /* Los tableros de administración agregan sobre miles de filas. Calcularlo
       en cada carga no aguanta el pico de las siete, así que se materializa y
       se refresca por evento en vez de por consulta.

       `CONCURRENTLY` en el refresco exige un índice único: sin él, refrescar
       bloquearía la vista y el tablero se quedaría en blanco mientras tanto. */
    await q.query(`
      CREATE MATERIALIZED VIEW mv_recaudacion_mensual AS
      SELECT date_trunc('month', p.pagado_en)::date AS mes,
             SUM(p.monto)                            AS recaudado,
             COUNT(*)                                AS operaciones
        FROM pagos p
       WHERE p.estado = 'confirmado' AND p.eliminado_en IS NULL
       GROUP BY 1
    `);
    await q.query(
      `CREATE UNIQUE INDEX uq_mv_recaudacion ON mv_recaudacion_mensual (mes)`,
    );

    await q.query(`
      CREATE MATERIALIZED VIEW mv_ocupacion_aulas AS
      SELECT a.id                AS aula_id,
             a.anio_lectivo_id,
             n.nombre            AS nivel,
             a.cupo,
             COUNT(m.id) FILTER (WHERE m.estado = 'activa') AS matriculados,
             ROUND(
               COUNT(m.id) FILTER (WHERE m.estado = 'activa')::numeric
               / NULLIF(a.cupo, 0) * 100, 1
             ) AS ocupacion_pct
        FROM aulas a
        JOIN grados g  ON g.id = a.grado_id
        JOIN niveles n ON n.id = g.nivel_id
        LEFT JOIN matriculas m ON m.aula_id = a.id AND m.eliminado_en IS NULL
       WHERE a.eliminado_en IS NULL
       GROUP BY a.id, a.anio_lectivo_id, n.nombre, a.cupo
    `);
    await q.query(
      `CREATE UNIQUE INDEX uq_mv_ocupacion ON mv_ocupacion_aulas (aula_id)`,
    );

    await q.query(`
      CREATE MATERIALIZED VIEW mv_deuda_por_matricula AS
      SELECT c.matricula_id,
             SUM(c.monto_neto - COALESCE(ap.aplicado, 0)) AS deuda,
             MIN(c.vence_en) FILTER (
               WHERE c.monto_neto - COALESCE(ap.aplicado, 0) > 0
             ) AS vence_mas_antiguo
        FROM cargos c
        LEFT JOIN LATERAL (
          SELECT COALESCE(SUM(pa.monto), 0) AS aplicado
            FROM pago_aplicaciones pa
            JOIN pagos p ON p.id = pa.pago_id AND p.estado = 'confirmado'
           WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL
        ) ap ON true
       WHERE c.estado <> 'anulado' AND c.eliminado_en IS NULL
       GROUP BY c.matricula_id
    `);
    await q.query(
      `CREATE UNIQUE INDEX uq_mv_deuda ON mv_deuda_por_matricula (matricula_id)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const vista of [
      'mv_deuda_por_matricula',
      'mv_ocupacion_aulas',
      'mv_recaudacion_mensual',
    ]) {
      await q.query(`DROP MATERIALIZED VIEW IF EXISTS ${vista}`);
    }

    for (const tabla of [
      'archivos',
      'leccion_progreso',
      'bloques_contenido',
      'lecciones',
      'unidades',
    ]) {
      await q.query(`DROP TABLE IF EXISTS ${tabla} CASCADE`);
    }
  }
}
