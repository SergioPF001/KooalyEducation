import type { DataSourceOptions } from 'typeorm';
import type { Env } from '../config/env.schema';

/**
 * Opciones de conexión, compartidas por la aplicación y por la CLI de
 * migraciones. Se definen una sola vez para que no puedan divergir: una CLI
 * apuntando a otra base es de los errores más caros de descubrir.
 *
 * Este módulo es deliberadamente *puro*: no valida el entorno ni construye
 * nada al importarse. La validación vive en `data-source.ts`, que es el punto
 * de entrada de la CLI. Si estuviera aquí, cualquier prueba que tocara la
 * configuración de la base exigiría un entorno completo solo para importar.
 */
export function opcionesDataSource(
  env: Pick<
    Env,
    | 'DB_HOST'
    | 'DB_PORT'
    | 'DB_USER'
    | 'DB_PASSWORD'
    | 'DB_NAME'
    | 'DB_SSL'
    | 'DB_LOGGING'
    | 'DB_POOL_SIZE'
  >,
  raiz: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,

    /* Nunca. El esquema solo cambia por migración revisable. */
    synchronize: false,
    logging: env.DB_LOGGING ? ['query', 'error', 'warn'] : ['error', 'warn'],

    entities: [`${raiz}/**/*.entity.{ts,js}`],
    migrations: [`${raiz}/shared/database/migrations/*.{ts,js}`],
    migrationsTableName: 'migraciones',

    extra: {
      max: env.DB_POOL_SIZE,
      /* Con PgBouncer en modo transacción, una sentencia o una transacción que
         se eterniza retiene la conexión para todos: se cortan por tiempo. */
      statement_timeout: 30_000,
      idle_in_transaction_session_timeout: 10_000,
    },
  };
}
