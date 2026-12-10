import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Aulas y cursos ya se eliminan de verdad —baja lógica—, y sus restricciones
 * únicas contaban también las filas eliminadas: borrar el «5.º B» impedía
 * crear otro «5.º B» en el mismo año, y un curso borrado se quedaba con su
 * código para siempre.
 *
 * Pasan a índices únicos parciales sobre lo vigente, como ya se hizo con los
 * nombres de área. El aula conserva el nombre `uq_aula`, que es el que el
 * filtro de errores reconoce.
 */
export class UnicosSoloVigentes1757003300000 implements MigrationInterface {
  name = 'UnicosSoloVigentes1757003300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE aulas DROP CONSTRAINT IF EXISTS uq_aula`);
    await q.query(
      `CREATE UNIQUE INDEX uq_aula
         ON aulas (anio_lectivo_id, grado_id, letra) WHERE eliminado_en IS NULL`,
    );

    await q.query(
      `ALTER TABLE cursos DROP CONSTRAINT IF EXISTS cursos_codigo_key`,
    );
    await q.query(
      `CREATE UNIQUE INDEX uq_curso_codigo_vigente
         ON cursos (codigo) WHERE eliminado_en IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS uq_curso_codigo_vigente`);
    await q.query(
      `ALTER TABLE cursos ADD CONSTRAINT cursos_codigo_key UNIQUE (codigo)`,
    );
    await q.query(`DROP INDEX IF EXISTS uq_aula`);
    await q.query(
      `ALTER TABLE aulas ADD CONSTRAINT uq_aula UNIQUE (anio_lectivo_id, grado_id, letra)`,
    );
  }
}
