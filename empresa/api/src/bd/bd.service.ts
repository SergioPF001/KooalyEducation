import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, types, type PoolClient, type QueryResultRow } from 'pg';
import { CONFIG, type Config } from '../config';
import { contextoActual, SISTEMA, type Contexto } from './contexto';

/* Las fechas (`date`) llegan como texto AAAA-MM-DD: convertidas a Date, el
   huso horario las correría un día. Los montos (`numeric`) llegan como número. */
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => Number(v));

/** Lo mínimo para consultar, sea el pool o la conexión de una transacción. */
export interface Consultor {
  consultar<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]>;
  uno<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T | null>;
  ejecutar(sql: string, params?: unknown[]): Promise<number>;
  /** Lo mismo saltando el aislamiento por filas (ver `comoSistema` en contexto.ts). */
  comoSistema<T>(trabajo: (bd: Consultor) => Promise<T>): Promise<T>;
}

const conexion = (config: Config) => ({
  host: config.DB_HOST,
  port: config.DB_PORT,
  database: config.DB_NAME,
  ssl: config.DB_SSL ? { rejectUnauthorized: true } : undefined,
});
// «Hoy» y los vencimientos se cuentan en hora de Lima, no en la del servidor.
const HUSO = '-c TimeZone=America/Lima';

/** Las conexiones de la API: un rol que no es dueño de nada y al que se le aplica RLS. */
export function crearPool(config: Config): Pool {
  return new Pool({
    ...conexion(config),
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    max: 10,
    options: HUSO,
  });
}

/** El dueño de las tablas, solo para migrar y para los scripts de administración. */
export function crearPoolDueno(config: Config): Pool {
  return new Pool({
    ...conexion(config),
    user: config.DB_DUENO_USUARIO ?? config.DB_USER,
    password: config.DB_DUENO_CONTRASENA ?? config.DB_PASSWORD,
    max: 2,
    options: `${HUSO} -c app.rol=sistema`,
  });
}

/** Le dice a PostgreSQL quién pregunta. `local`: solo hasta que termine la transacción. */
const presentar = (cliente: PoolClient, c: Contexto, local: boolean) =>
  cliente.query(`SELECT set_config('app.rol', $1, $3), set_config('app.usuario', $2, $3)`, [
    c.rol,
    c.usuarioId ?? '',
    local,
  ]);

function consultor(cliente: PoolClient, inicial: Contexto): Consultor {
  let actual = inicial;
  const c: Consultor = {
    async consultar<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
      return (await cliente.query<T>(sql, params)).rows;
    },
    async uno<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
      const fila: T | undefined = (await cliente.query<T>(sql, params)).rows[0];
      return fila ?? null;
    },
    async ejecutar(sql: string, params: unknown[] = []) {
      return (await cliente.query(sql, params)).rowCount ?? 0;
    },
    async comoSistema<T>(trabajo: (bd: Consultor) => Promise<T>): Promise<T> {
      const previo = actual;
      await presentar(cliente, (actual = SISTEMA), true);
      const resultado = await trabajo(c);
      // Si falla, la transacción entera se deshace: no hay nada que restaurar.
      await presentar(cliente, (actual = previo), true);
      return resultado;
    },
  };
  return c;
}

/**
 * SQL directo sobre `pg`. La base es pequeña y las reglas viven en los
 * servicios; un ORM aquí sería más ceremonia que ayuda.
 *
 * Cada conexión que se toma del pool se presenta primero con el contexto de la
 * petición en curso: nunca hereda la identidad de quien la usó antes.
 */
@Injectable()
export class Bd implements Consultor, OnModuleDestroy {
  readonly pool: Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = crearPool(config);
  }

  private async con<T>(
    trabajo: (bd: Consultor, cliente: PoolClient) => Promise<T>,
    contexto = contextoActual(),
  ) {
    const cliente = await this.pool.connect();
    try {
      await presentar(cliente, contexto, false);
      return await trabajo(consultor(cliente, contexto), cliente);
    } finally {
      cliente.release();
    }
  }

  consultar<T extends QueryResultRow>(sql: string, params?: unknown[]) {
    return this.con((bd) => bd.consultar<T>(sql, params));
  }
  uno<T extends QueryResultRow>(sql: string, params?: unknown[]) {
    return this.con((bd) => bd.uno<T>(sql, params));
  }
  ejecutar(sql: string, params?: unknown[]) {
    return this.con((bd) => bd.ejecutar(sql, params));
  }
  comoSistema<T>(trabajo: (bd: Consultor) => Promise<T>) {
    return this.con(trabajo, SISTEMA);
  }

  /** Todo lo de `trabajo` se confirma junto o no se confirma. */
  async transaccion<T>(trabajo: (tx: Consultor) => Promise<T>): Promise<T> {
    return this.con(async (bd, cliente) => {
      try {
        await cliente.query('BEGIN');
        const resultado = await trabajo(bd);
        await cliente.query('COMMIT');
        return resultado;
      } catch (error) {
        await cliente.query('ROLLBACK').catch(() => undefined);
        throw error;
      }
    });
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
