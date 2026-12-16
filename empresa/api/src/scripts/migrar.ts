/**
 * Crea la base `DB_NAME` si no existe y aplica las migraciones pendientes.
 * Uso: npm run empresa:migrar   (desde la raíz)
 */
import { Client } from 'pg';
import { crearPoolDueno } from '../bd/bd.service';
import { migrar, prepararRolApi } from '../bd/migraciones';
import { leerConfig } from '../config';

async function main() {
  const config = leerConfig();
  const admin = new Client({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_DUENO_USUARIO ?? config.DB_USER,
    password: config.DB_DUENO_CONTRASENA ?? config.DB_PASSWORD,
    database: 'postgres',
    ssl: config.DB_SSL ? { rejectUnauthorized: true } : undefined,
  });
  await admin.connect();
  const existe = await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [config.DB_NAME]);
  if (!existe.rowCount) {
    if (!/^[a-z_][a-z0-9_]*$/.test(config.DB_NAME)) throw new Error('DB_NAME inválido');
    await admin.query(`CREATE DATABASE ${config.DB_NAME}`);
    console.log(`Base de datos creada: ${config.DB_NAME}`);
  }
  await admin.end();

  const pool = crearPoolDueno(config);
  await migrar(pool);
  await prepararRolApi(pool, config, console.warn);
  await pool.end();
  console.log('Migraciones al día.');
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
