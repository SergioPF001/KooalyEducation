import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Un medio con creador puede tener uso histórico de más de un colegio. */
export const COMPARTIR_MEDIOS_CONFLICTIVOS = `
  UPDATE medios_pago mp SET institucion_id = NULL
   WHERE mp.institucion_id IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM pagos p
       JOIN matriculas m ON m.id = p.matricula_id
       JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
       WHERE p.medio_pago_id = mp.id
         AND an.institucion_id <> mp.institucion_id
     )`;

export class MediosCompartidosConflictivos1757004600000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(COMPARTIR_MEDIOS_CONFLICTIVOS);
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'No se atribuyen medios compartidos a un colegio sin evidencia inequívoca.',
      ),
    );
  }
}
