import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Índices de los filtros de identidad/alcance. Código de alumno ya es UNIQUE
 * (B-tree); email/documento por institución también: no se duplican esos índices.
 * En tablas grandes desplegar en ventana de mantenimiento (migración transaccional).
 */
export class IndicesDeSeguridad1757004300000 implements MigrationInterface {
  name = 'IndicesDeSeguridad1757004300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE INDEX ix_seg_usuario_email ON usuarios USING btree (email) WHERE eliminado_en IS NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_usuario_documento ON usuarios USING btree (institucion_id, doc_numero) WHERE eliminado_en IS NULL AND doc_numero IS NOT NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_sesion_familia_vigente ON sesiones_acceso USING btree (familia_id, usuario_id, expira_en) WHERE revocado_en IS NULL AND eliminado_en IS NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_matricula_anio ON matriculas USING btree (anio_lectivo_id, alumno_id) WHERE eliminado_en IS NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_asignacion_curso ON asignaciones USING btree (curso_id, anio_lectivo_id) WHERE eliminado_en IS NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_aula_tutor ON aulas USING btree (tutor_docente_id) WHERE eliminado_en IS NULL`,
    );
    await q.query(
      `CREATE INDEX ix_seg_participante_activo ON conversacion_participantes USING btree (usuario_id, conversacion_id) WHERE eliminado_en IS NULL AND salio_en IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP INDEX ix_seg_participante_activo');
    await q.query('DROP INDEX ix_seg_aula_tutor');
    await q.query('DROP INDEX ix_seg_asignacion_curso');
    await q.query('DROP INDEX ix_seg_matricula_anio');
    await q.query('DROP INDEX ix_seg_sesion_familia_vigente');
    await q.query('DROP INDEX ix_seg_usuario_documento');
    await q.query('DROP INDEX ix_seg_usuario_email');
  }
}
