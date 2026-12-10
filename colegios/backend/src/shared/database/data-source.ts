import 'reflect-metadata';
import { join } from 'node:path';
import { config as cargarDotenv } from 'dotenv';
import { DataSource } from 'typeorm';
import { validarEnv } from '../config/env.schema';
import { opcionesDataSource } from './opciones-conexion';

/**
 * Instancia para la CLI: `npm run migracion:correr`, `migracion:revertir`.
 *
 * La aplicación *no* usa esta: construye la suya desde `DatabaseModule`, con
 * la configuración ya validada por Nest. Este archivo existe solo porque la
 * CLI de TypeORM necesita un `DataSource` exportado por defecto, y por eso
 * puede permitirse validar el entorno al cargarse.
 */
cargarDotenv({ path: ['.env.local', '.env'], quiet: true });

const env = validarEnv(process.env);

/* La CLI migra y siembra: necesita al dueño de las tablas. La aplicación, en
   cambio, corre con DB_USER, que no puede alterar el esquema. */
export default new DataSource(
  opcionesDataSource(
    {
      ...env,
      DB_USER: env.DB_MIGRACION_USER ?? env.DB_USER,
      DB_PASSWORD: env.DB_MIGRACION_PASSWORD ?? env.DB_PASSWORD,
    },
    join(__dirname, '..', '..'),
  ),
);
