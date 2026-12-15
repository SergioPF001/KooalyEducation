/**
 * Crea o pone al día el rol con que se conecta la aplicación.
 *
 *   npm run db:rol-app
 *
 * La aplicación no debe entrar como `postgres`: un superusuario se salta RLS
 * —la de `comentarios_libreta` y la de aislamiento por colegio no servían de
 * nada— y, si alguna vez se colara una inyección SQL, tendría la base entera,
 * hasta ejecutar programas del servidor con `COPY ... PROGRAM`.
 *
 * Se conecta con DB_MIGRACION_USER (el dueño de las tablas) y deja a DB_USER
 * con lo justo: leer y escribir datos. Sin crear ni alterar tablas, sin crear
 * roles ni bases, sin saltarse RLS. Es idempotente: correrlo de nuevo tras una
 * migración no cambia nada salvo cubrir lo nuevo.
 */
import { config as cargarDotenv } from 'dotenv';
import { Client } from 'pg';
import { validarEnv } from '../config/env.schema';

cargarDotenv({ path: ['.env.local', '.env'], quiet: true });

const IDENTIFICADOR = /^[a-z_][a-z0-9_]{0,62}$/;

async function main(): Promise<void> {
  const env = validarEnv(process.env);
  const dueno = env.DB_MIGRACION_USER;
  const rol = env.DB_USER;

  if (!dueno) {
    throw new Error(
      'Falta DB_MIGRACION_USER: es el dueño de las tablas, con quien se crea el rol.',
    );
  }
  if (rol === dueno || rol === 'postgres') {
    throw new Error(
      `DB_USER (${rol}) tiene que ser un rol propio de la aplicación, distinto del dueño.`,
    );
  }
  if (!IDENTIFICADOR.test(rol)) {
    throw new Error(`DB_USER «${rol}» no es un nombre de rol válido.`);
  }
  if (env.DB_PASSWORD.length < 24) {
    throw new Error(
      'DB_PASSWORD del rol de la aplicación debe tener al menos 24 caracteres.',
    );
  }

  const bd = new Client({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: dueno,
    password: env.DB_MIGRACION_PASSWORD ?? '',
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
  });
  await bd.connect();

  /* Los identificadores y la contraseña no pueden ir como `$1` en DDL: se
     arman con `format(%I, %L)`, que los cita del lado del servidor. */
  const ejecutar = async (plantilla: string, ...valores: string[]) => {
    const { rows } = await bd.query<{ sql: string }>(
      `SELECT format($1, ${valores.map((_, i) => `$${i + 2}::text`).join(', ')}) AS sql`,
      [plantilla, ...valores],
    );
    await bd.query(rows[0].sql);
  };

  try {
    await bd.query('BEGIN');

    const existe = await bd.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [
      rol,
    ]);
    if (!existe.rowCount) await ejecutar('CREATE ROLE %I LOGIN', rol);
    await ejecutar(
      'ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD %L',
      rol,
      env.DB_PASSWORD,
    );

    await ejecutar(
      'GRANT CONNECT, TEMPORARY ON DATABASE %I TO %I',
      env.DB_NAME,
      rol,
    );
    /* En PostgreSQL < 15 cualquiera puede crear tablas en `public`. */
    await bd.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
    await ejecutar('GRANT USAGE ON SCHEMA public TO %I', rol);

    await ejecutar(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I',
      rol,
    );
    await ejecutar(
      'GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO %I',
      rol,
    );
    /* El historial de migraciones se lee (TypeORM lo consulta), no se escribe. */
    await ejecutar(
      'REVOKE INSERT, UPDATE, DELETE ON TABLE migraciones FROM %I',
      rol,
    );

    /* Los tableros de reportes se refrescan con `REFRESH MATERIALIZED VIEW`,
       que pide ser dueño de la vista o, desde PostgreSQL 17, el permiso
       MAINTAIN. Sin él, cada cargo o pago dejaba un error en la bandeja de
       salida. Es lo único que el rol hace sobre la estructura, y no la cambia:
       solo vuelve a calcular lo que la vista ya define. */
    const { rows: version } = await bd.query<{ n: number }>(
      `SELECT current_setting('server_version_num')::int AS n`,
    );
    if (version[0].n >= 170000) {
      const { rows: vistas } = await bd.query<{ nombre: string }>(
        `SELECT matviewname AS nombre FROM pg_matviews WHERE schemaname = 'public'`,
      );
      for (const { nombre } of vistas) {
        await ejecutar('GRANT MAINTAIN ON %I TO %I', nombre, rol);
      }
    } else {
      console.warn(
        'PostgreSQL < 17: el rol de la app no podrá refrescar las vistas de reportes; háganlo con el dueño.',
      );
    }

    /* Los comentarios de tutoría se escriben con `SET LOCAL ROLE
       kooaly_tutoria`, que es lo que somete la escritura a su RLS. La migración
       que crea ese rol solo se lo concede a quien la ejecuta (el dueño), así
       que sin esta pertenencia el rol de la app no podía asumirlo y ningún
       tutor lograba guardar un comentario. Con NOINHERIT no hereda nada: solo
       puede cambiarse a él de forma explícita. */
    const { rows: tutoria } = await bd.query(
      `SELECT 1 FROM pg_roles WHERE rolname = 'kooaly_tutoria'`,
    );
    if (tutoria.length) await ejecutar('GRANT kooaly_tutoria TO %I', rol);

    /* Lo que creen las migraciones futuras nace ya con estos permisos. */
    await ejecutar(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I',
      dueno,
      rol,
    );
    await ejecutar(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO %I',
      dueno,
      rol,
    );

    await bd.query('COMMIT');

    const { rows } = await bd.query<Record<string, boolean>>(
      `SELECT rolsuper AS superusuario, rolbypassrls AS salta_rls, rolcreaterole AS crea_roles,
              rolcreatedb AS crea_bases
         FROM pg_roles WHERE rolname = $1`,
      [rol],
    );
    console.log(`Rol «${rol}» listo:`, rows[0]);
  } catch (error) {
    await bd.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await bd.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
