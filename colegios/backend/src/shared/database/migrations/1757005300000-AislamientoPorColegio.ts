import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Row Level Security por colegio en las tablas que llevan `institucion_id`.
 *
 * El aislamiento ya lo hace la aplicación —cada consulta filtra por el colegio
 * del actor y `GuardiaAlcanceRecursos` comprueba cada id de la ruta—. Esto es
 * la segunda llave: si algún día una consulta olvida el filtro, la base
 * devuelve igual solo lo del colegio de quien pregunta.
 *
 * El colegio llega en `app.institucion_id`, que la aplicación fija con
 * `set_config(..., true)` al empezar cada transacción de una petición
 * autenticada (local a la transacción: con PgBouncer en modo transacción, un
 * valor de sesión pasaría de un cliente a otro).
 *
 * Sin colegio en contexto —el inicio de sesión, las colas, la IPN de Izipay—
 * la política no filtra: esos caminos no tienen a quién atribuirle un colegio
 * y siguen protegidos por la aplicación. Las filas compartidas (`NULL`, los
 * medios de pago comunes) se leen desde cualquier colegio pero no se escriben.
 *
 * Sin `FORCE`: el dueño de las tablas (migraciones, semillas) no se filtra. La
 * aplicación se conecta con otro rol (`npm run db:rol-app`), que sí.
 */
const TABLAS = [
  'ajustes_cobro',
  'anios_lectivos',
  'anuncios_portal',
  'areas',
  'becas',
  'conceptos_cobrables',
  'cursos',
  'medios_pago',
  'nexa_conversaciones',
  'pagos_en_linea',
  'sedes',
  'usuarios',
] as const;

export class AislamientoPorColegio1757005300000 implements MigrationInterface {
  name = 'AislamientoPorColegio1757005300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE OR REPLACE FUNCTION kooaly_institucion() RETURNS uuid
        LANGUAGE sql STABLE PARALLEL SAFE
        AS $$ SELECT NULLIF(current_setting('app.institucion_id', true), '')::uuid $$`);

    for (const tabla of TABLAS) {
      await q.query(`ALTER TABLE ${tabla} ENABLE ROW LEVEL SECURITY`);
      await q.query(`
        CREATE POLICY aislamiento_colegio ON ${tabla}
          USING (
            kooaly_institucion() IS NULL
            OR institucion_id IS NULL
            OR institucion_id = kooaly_institucion()
          )
          WITH CHECK (
            kooaly_institucion() IS NULL
            OR institucion_id = kooaly_institucion()
          )`);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const tabla of TABLAS) {
      await q.query(`DROP POLICY IF EXISTS aislamiento_colegio ON ${tabla}`);
      await q.query(`ALTER TABLE ${tabla} DISABLE ROW LEVEL SECURITY`);
    }
    await q.query(`DROP FUNCTION IF EXISTS kooaly_institucion()`);
  }
}
