import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, types, type PoolClient, type QueryResultRow } from 'pg';
import { CONFIG, type Config } from '../config';

/* Las fechas (`date`) llegan como texto AAAA-MM-DD: convertidas a Date, el
   huso horario las correría un día. Los montos (`numeric`) llegan como número. */
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => Number(v));

/** Lo mínimo para consultar, sea el pool o la conexión de una transacción. */
export interface Consultor {
  consultar<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]>;
  uno<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T | null>;
  ejecutar(sql: string, params?: unknown[]): Promise<number>;
}

export function crearPool(config: Config): Pool {
  return new Pool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    ssl: config.DB_SSL ? { rejectUnauthorized: true } : undefined,
    max: 10,
    // «Hoy» y los vencimientos se cuentan en hora de Lima, no en la del servidor.
    options: '-c TimeZone=America/Lima',
  });
}

function consultor(cliente: Pool | PoolClient): Consultor {
  return {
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
  };
}

/**
 * SQL directo sobre `pg`. La base es pequeña y las reglas viven en los
 * servicios; un ORM aquí sería más ceremonia que ayuda.
 */
@Injectable()
export class Bd implements Consultor, OnModuleDestroy {
  readonly pool: Pool;
  private readonly directo: Consultor;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = crearPool(config);
    this.directo = consultor(this.pool);
  }

  consultar<T extends QueryResultRow>(sql: string, params?: unknown[]) {
    return this.directo.consultar<T>(sql, params);
  }
  uno<T extends QueryResultRow>(sql: string, params?: unknown[]) {
    return this.directo.uno<T>(sql, params);
  }
  ejecutar(sql: string, params?: unknown[]) {
    return this.directo.ejecutar(sql, params);
  }

  /** Todo lo de `trabajo` se confirma junto o no se confirma. */
  async transaccion<T>(trabajo: (tx: Consultor) => Promise<T>): Promise<T> {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      const resultado = await trabajo(consultor(cliente));
      await cliente.query('COMMIT');
      return resultado;
    } catch (error) {
      await cliente.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      cliente.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
