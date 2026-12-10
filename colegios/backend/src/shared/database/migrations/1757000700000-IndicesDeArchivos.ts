import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Índices para resolver «¿quién puede ver este archivo?».
 *
 * Las tablas de adjuntos se crearon indexadas por su dueño —el mensaje, la
 * entrega—, que es como se leen al pintar un hilo. Pero el guardián pregunta al
 * revés: parte del archivo y busca quién lo enlaza. Sin estos índices, cada
 * miniatura de una conversación recorrería `mensaje_adjuntos` entera.
 *
 * El de contenido es funcional sobre el `jsonb`: el identificador del archivo
 * vive dentro del bloque y no en una columna propia, porque el bloque guarda
 * formas distintas según su tipo.
 */
export class IndicesDeArchivos1757000700000 implements MigrationInterface {
  name = 'IndicesDeArchivos1757000700000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE INDEX ix_mensaje_adjunto_archivo ON mensaje_adjuntos (archivo_id)`,
    );
    await q.query(
      `CREATE INDEX ix_entrega_archivo_archivo ON entrega_archivos (archivo_id)`,
    );
    await q.query(
      `CREATE INDEX ix_bloque_archivo
         ON bloques_contenido ((contenido->>'archivoId'))
       WHERE contenido ? 'archivoId'`,
    );

    /* Barrer huérfanos —contenido escrito cuya fila nunca llegó a guardarse—
       es un recorrido por fecha, no por identificador. */
    await q.query(
      `CREATE INDEX ix_archivo_creado ON archivos (creado_en) WHERE eliminado_en IS NULL`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const indice of [
      'ix_archivo_creado',
      'ix_bloque_archivo',
      'ix_entrega_archivo_archivo',
      'ix_mensaje_adjunto_archivo',
    ]) {
      await q.query(`DROP INDEX IF EXISTS ${indice}`);
    }
  }
}
