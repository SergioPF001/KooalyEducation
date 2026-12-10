import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Si el aula recibe matrículas nuevas.
 *
 * Hasta ahora «abierta» se deducía de comparar matriculados con el cupo: un
 * aula con lugar siempre aceptaba alumnos. El colegio necesita además poder
 * cerrarla a mano —empezó el año, la sección ya está armada— aunque sobren
 * lugares. Arranca abierta, que es como se comportaban todas.
 */
export class MatriculaAbiertaPorAula1757002100000 implements MigrationInterface {
  name = 'MatriculaAbiertaPorAula1757002100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE aulas ADD COLUMN matricula_abierta boolean NOT NULL DEFAULT true`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE aulas DROP COLUMN IF EXISTS matricula_abierta`);
  }
}
