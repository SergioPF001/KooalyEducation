import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Conserva todos los IDs/historial. Solo atribuye registros con una única
 * institución respaldada por creador o uso; lo ambiguo queda compartido de
 * solo lectura. No elige arbitrariamente el primer colegio de la base.
 */
export class CatalogosPorInstitucion1757004500000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    for (const tabla of [
      'areas',
      'cursos',
      'conceptos_cobrables',
      'becas',
      'medios_pago',
    ]) {
      await q.query(
        `ALTER TABLE ${tabla} ADD COLUMN institucion_id uuid REFERENCES instituciones(id) ON DELETE RESTRICT`,
      );
      await q.query(
        `CREATE INDEX ix_${tabla}_institucion ON ${tabla}(institucion_id) WHERE eliminado_en IS NULL`,
      );
    }
    const usos: Record<string, string> = {
      cursos:
        'SELECT a.curso_id AS id, an.institucion_id FROM asignaciones a JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
      conceptos_cobrables:
        'SELECT c.concepto_id AS id, an.institucion_id FROM cargos c JOIN matriculas m ON m.id = c.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
      becas:
        'SELECT b.beca_id AS id, an.institucion_id FROM becas_asignadas b JOIN matriculas m ON m.id = b.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
      // Medios sembrados sin creador son estándares compartidos (incluye Izipay).
      medios_pago: 'SELECT id, institucion_id FROM medios_pago WHERE false',
      areas:
        'SELECT c.area_id AS id, c.institucion_id FROM cursos c WHERE c.institucion_id IS NOT NULL',
    };
    for (const [tabla, uso] of Object.entries(usos)) {
      await q.query(`WITH evidencias AS (
        SELECT t.id, u.institucion_id FROM ${tabla} t JOIN usuarios u ON u.id = t.creado_por
        UNION ${uso}
      ), propietarios AS (
        SELECT id, MIN(institucion_id::text)::uuid AS institucion_id FROM evidencias
        GROUP BY id HAVING COUNT(DISTINCT institucion_id) = 1
      ) UPDATE ${tabla} t SET institucion_id = p.institucion_id FROM propietarios p WHERE p.id = t.id`);
    }
    // Un curso compartido debe seguir encontrando su área en cualquier colegio.
    await q.query(`UPDATE areas a SET institucion_id = NULL
      WHERE EXISTS (SELECT 1 FROM cursos c WHERE c.area_id = a.id AND c.institucion_id IS NULL)`);
    await q.query('DROP INDEX IF EXISTS uq_area_nombre_vigente');
    await q.query('DROP INDEX IF EXISTS uq_curso_codigo_vigente');
    await q.query(
      'ALTER TABLE becas DROP CONSTRAINT IF EXISTS becas_nombre_key',
    );
    await q.query(
      'ALTER TABLE medios_pago DROP CONSTRAINT IF EXISTS medios_pago_codigo_key',
    );
    await q.query(
      'CREATE UNIQUE INDEX uq_area_nombre_vigente ON areas (institucion_id, lower(nombre)) NULLS NOT DISTINCT WHERE eliminado_en IS NULL',
    );
    await q.query(
      'CREATE UNIQUE INDEX uq_curso_codigo_vigente ON cursos (institucion_id, codigo) NULLS NOT DISTINCT WHERE eliminado_en IS NULL',
    );
    await q.query(
      'CREATE UNIQUE INDEX uq_beca_institucion_nombre ON becas (institucion_id, nombre) NULLS NOT DISTINCT',
    );
    await q.query(
      'CREATE UNIQUE INDEX uq_medio_institucion_codigo ON medios_pago (institucion_id, codigo) NULLS NOT DISTINCT',
    );
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'No se elimina el aislamiento de catálogos: fusionaría datos de distintos colegios. Restaurar un respaldo anterior si se requiere revertir.',
      ),
    );
  }
}
