import { Redis } from 'ioredis';
import { AppConfig } from '../config/config.module';

export { AppConfig };

/**
 * Cliente de Redis para el adaptador del WebSocket.
 *
 * Es distinto del de la caché en dos cosas que importan: mantiene la cola de
 * comandos aunque la conexión se caiga —perder una emisión es peor que
 * esperarla— y reintenta indefinidamente, porque el canal entre instancias
 * tiene que restablecerse solo.
 */
export function crearRedisTiempoReal(config: AppConfig, nombre: string): Redis {
  const password = config.get('REDIS_PASSWORD');

  const cliente = new Redis({
    host: config.get('REDIS_HOST'),
    port: config.get('REDIS_PORT'),
    ...(password ? { password } : {}),
    db: config.get('REDIS_DB'),
    keyPrefix: `${config.get('REDIS_PREFIJO')}:ws:`,
    connectionName: nombre,

    maxRetriesPerRequest: null,
    enableOfflineQueue: true,
    retryStrategy: (intentos) => Math.min(intentos * 200, 5_000),
  });

  return cliente;
}
