import type { MigrationInterface, QueryRunner } from 'typeorm';
export class NotasManualesPorCriterio1757001800000 implements MigrationInterface {
  name = 'NotasManualesPorCriterio1757001800000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE notas_manuales_criterio (id uuid PRIMARY KEY, matricula_id uuid NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE, criterio_id uuid NOT NULL REFERENCES criterios(id) ON DELETE CASCADE, periodo_id uuid NOT NULL REFERENCES periodos(id) ON DELETE CASCADE, nota numeric(4,2) NOT NULL CHECK(nota>=0 AND nota<=20), creado_en timestamptz NOT NULL DEFAULT now(), actualizado_en timestamptz NOT NULL DEFAULT now(), eliminado_en timestamptz, CONSTRAINT uq_nota_manual_criterio UNIQUE(matricula_id,criterio_id,periodo_id))`,
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE IF EXISTS notas_manuales_criterio');
  }
}
