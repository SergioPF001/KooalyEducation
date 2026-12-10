import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * La configuración del colegio desde el panel.
 *
 *  · El logo: un archivo del almacén, como cualquier adjunto. Se guarda su
 *    identificador y no los bytes: servirlo, cachearlo y retirarlo ya lo
 *    resuelve el módulo de archivos. Si el archivo se borra, el colegio se
 *    queda sin logo —y las pantallas vuelven al escudo por defecto— en vez de
 *    apuntar a nada.
 *  · La plantilla de la libreta: por ahora solo existe «base», pero se guarda
 *    ya para que añadir otra sea sumar un diseño y no una columna.
 *  · Un permiso propio, `institucion:configurar`: cambiar el nombre y el logo
 *    que salen en cada libreta no es tarea de quien lleva las aulas.
 *  · El nombre de un área deja de ser único para siempre y pasa a ser único
 *    entre las vigentes: con el `UNIQUE` de la columna, un área borrada
 *    bloqueaba para siempre volver a crear una con su nombre.
 */
export class ConfiguracionInstitucional1757002300000 implements MigrationInterface {
  name = 'ConfiguracionInstitucional1757002300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        ADD COLUMN logo_archivo_id uuid REFERENCES archivos(id) ON DELETE SET NULL,
        ADD COLUMN plantilla_boleta varchar(40) NOT NULL DEFAULT 'base'
    `);

    await q.query(
      `INSERT INTO permisos (id, recurso, accion, descripcion)
       VALUES ($1, 'institucion', 'configurar', 'Nombre, logo, áreas y plantillas del colegio')
       ON CONFLICT (recurso, accion) DO NOTHING`,
      [uuidv7()],
    );
    /* El admin completo tiene todos los permisos: también el nuevo. */
    await q.query(
      `INSERT INTO rol_permisos (id, rol_id, permiso_id)
       SELECT $1, r.id, p.id
         FROM roles r, permisos p
        WHERE r.codigo = 'admin' AND p.recurso = 'institucion' AND p.accion = 'configurar'
       ON CONFLICT (rol_id, permiso_id) DO NOTHING`,
      [uuidv7()],
    );

    await q.query(
      `ALTER TABLE areas DROP CONSTRAINT IF EXISTS areas_nombre_key`,
    );
    await q.query(
      `CREATE UNIQUE INDEX uq_area_nombre_vigente
         ON areas (lower(nombre)) WHERE eliminado_en IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS uq_area_nombre_vigente`);
    await q.query(
      `ALTER TABLE areas ADD CONSTRAINT areas_nombre_key UNIQUE (nombre)`,
    );
    await q.query(
      `DELETE FROM rol_permisos
        WHERE permiso_id IN (SELECT id FROM permisos
                              WHERE recurso = 'institucion' AND accion = 'configurar')`,
    );
    await q.query(
      `DELETE FROM permisos WHERE recurso = 'institucion' AND accion = 'configurar'`,
    );
    await q.query(`
      ALTER TABLE instituciones
        DROP COLUMN IF EXISTS plantilla_boleta,
        DROP COLUMN IF EXISTS logo_archivo_id
    `);
  }
}
