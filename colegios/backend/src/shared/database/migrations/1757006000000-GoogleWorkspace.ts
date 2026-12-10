import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Clases en vivo con el Google Workspace del colegio.
 *
 *  · `instituciones.google_dominio`: el dominio de su Workspace
 *    (`colegio.edu.pe`). Lo escribe el administrador del colegio después de
 *    autorizar a Kooaly en su consola de Google (delegación de todo el
 *    dominio). Único entre colegios: un dominio pertenece a uno solo, y así
 *    nadie puede atribuirse el de otro.
 *  · `google_verificado_en`: la última prueba de conexión que salió bien. Sin
 *    ella, las clases siguen con la cuenta organizadora de Kooaly.
 *  · `google_error` / `google_error_en`: el último fallo al crear una clase
 *    con el Workspace del colegio, para mostrárselo a su administrador.
 *  · `clases_en_vivo.google_organizador`: con qué cuenta se creó cada clase
 *    —el correo del docente, o nulo si fue con la de Kooaly—. El monitor y
 *    el borrado del evento hablan con Google como esa misma cuenta.
 */
export class GoogleWorkspace1757006000000 implements MigrationInterface {
  name = 'GoogleWorkspace1757006000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE instituciones
        ADD COLUMN google_dominio varchar(253),
        ADD COLUMN google_verificado_en timestamptz,
        ADD COLUMN google_error varchar(300),
        ADD COLUMN google_error_en timestamptz,
        ADD CONSTRAINT ck_institucion_google_dominio
          CHECK (google_dominio IS NULL OR google_dominio = lower(google_dominio))
    `);
    await q.query(`
      CREATE UNIQUE INDEX ux_institucion_google_dominio
        ON instituciones (google_dominio)
        WHERE google_dominio IS NOT NULL AND eliminado_en IS NULL
    `);
    await q.query(`
      ALTER TABLE clases_en_vivo
        ADD COLUMN google_organizador varchar(254)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE clases_en_vivo DROP COLUMN IF EXISTS google_organizador`,
    );
    await q.query(`DROP INDEX IF EXISTS ux_institucion_google_dominio`);
    await q.query(`
      ALTER TABLE instituciones
        DROP CONSTRAINT IF EXISTS ck_institucion_google_dominio,
        DROP COLUMN IF EXISTS google_error_en,
        DROP COLUMN IF EXISTS google_error,
        DROP COLUMN IF EXISTS google_verificado_en,
        DROP COLUMN IF EXISTS google_dominio
    `);
  }
}
