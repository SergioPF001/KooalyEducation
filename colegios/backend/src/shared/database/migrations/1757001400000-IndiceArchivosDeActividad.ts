import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Índice para «¿quién puede ver este archivo?» cuando el archivo es el
 * material que el docente adjuntó al crear una tarea o evaluación.
 *
 * Ese adjunto no vive en una columna propia ni en una tabla de enlace: viaja
 * dentro de `consigna`, en el arreglo `configuracion.archivos` del bloque de
 * configuración (ver `consignaDeActividad` en el portal de profesores). El
 * guardián de `actividades` busca por contención (`@>`) y no por
 * `jsonb_path_exists` justamente para poder apoyarse en este índice: sin él,
 * cada vista previa de un adjunto de tarea recorrería la tabla entera.
 */
export class IndiceArchivosDeActividad1757001400000 implements MigrationInterface {
  name = 'IndiceArchivosDeActividad1757001400000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE INDEX ix_actividad_consigna_archivos
         ON actividades USING GIN (consigna jsonb_path_ops)
       WHERE eliminado_en IS NULL`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_actividad_consigna_archivos`);
  }
}
