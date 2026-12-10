import type { MigrationInterface, QueryRunner } from 'typeorm';
import { sincronizarGrupoDeAula } from '../../../modules/mensajeria/application/grupos-de-aula';

/**
 * Un grupo de mensajería por aula, con sus alumnos y su tutor.
 *
 * Desde ahora lo mantiene `GruposDeAulaManejador` con cada cambio de aulas y
 * matrículas; acá se asegura que haya uno solo por aula —el índice— y se
 * crean los de las aulas que ya existían, con la misma función que usa el
 * manejador.
 */
export class GruposDeAula1757003400000 implements MigrationInterface {
  name = 'GruposDeAula1757003400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE UNIQUE INDEX uq_conversacion_de_aula
         ON conversaciones (contexto_id)
         WHERE contexto_tipo = 'aula' AND eliminado_en IS NULL`,
    );

    const aulas = (await q.query(
      `SELECT id FROM aulas WHERE eliminado_en IS NULL`,
    )) as { id: string }[];
    for (const aula of aulas) await sincronizarGrupoDeAula(q, aula.id);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS uq_conversacion_de_aula`);
    /* Los grupos sin mensajes se retiran; los que ya tienen conversación se
       conservan, porque borrarlos perdería lo que se dijo. */
    await q.query(
      `DELETE FROM conversaciones c
        WHERE c.contexto_tipo = 'aula'
          AND NOT EXISTS (SELECT 1 FROM mensajes m WHERE m.conversacion_id = c.id)`,
    );
  }
}
