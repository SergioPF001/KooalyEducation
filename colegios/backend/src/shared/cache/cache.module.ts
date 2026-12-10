import { Global, Logger, Module } from '@nestjs/common';
import { Redis, type RedisOptions } from 'ioredis';
import { AppConfig, ConfiguracionModule } from '../config/config.module';
import { CacheService } from './cache.service';
import { REDIS_CACHE } from './token';

export { REDIS_CACHE } from './token';

/**
 * Construye un cliente de Redis.
 *
 * Se comparte con las colas y el adaptador del WebSocket, que necesitan
 * clientes separados: BullMQ ocupa la conexión con bloqueos largos y el
 * adaptador la deja en modo suscripción, donde ya no admite otros comandos.
 * Una sola conexión para los tres se atasca.
 */
export function crearRedis(
  config: AppConfig,
  opciones: { db?: number; nombre: string },
): Redis {
  const log = new Logger(`Redis:${opciones.nombre}`);
  const cliente = new Redis(opcionesRedis(config, opciones));

  cliente.on('error', (error: Error) =>
    log.warn(`Conexión con problemas: ${error.message}`),
  );
  cliente.on('ready', () => log.log('Conectado'));

  return cliente;
}

/**
 * La configuración de un cliente, sin construirlo.
 *
 * Para las librerías que arman su propio cliente con su copia de `ioredis`:
 * una instancia de nuestra versión no pasa su `instanceof`, y la tratan como
 * si fuera configuración —conectándose a los valores por omisión, sin
 * contraseña ni prefijo—. Con las opciones, el cliente es el correcto sea
 * cual sea la versión que cada una trae. Sin `Connector`, que no se usa y
 * es lo único cuyo tipo cambia entre versiones.
 */
export function opcionesRedis(
  config: AppConfig,
  opciones: { db?: number; nombre: string },
): Omit<RedisOptions, 'Connector'> {
  const password = config.get('REDIS_PASSWORD');
  return {
    host: config.get('REDIS_HOST'),
    port: config.get('REDIS_PORT'),
    ...(password ? { password } : {}),
    db: opciones.db ?? config.get('REDIS_DB'),
    keyPrefix: `${config.get('REDIS_PREFIJO')}:`,
    connectionName: opciones.nombre,

    /* Que un Redis caído no cuelgue la petición: se falla rápido y quien llama
       cae a Postgres. La caché es un acelerador, no una dependencia dura. */
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
    connectTimeout: 3_000,

    retryStrategy: (intentos: number) => Math.min(intentos * 200, 5_000),
  };
}

/**
 * El cierre de las conexiones lo lleva el propio proceso al terminar: forzar
 * `quit` en el apagado cortaría comandos en vuelo del cierre ordenado.
 */
@Global()
@Module({
  imports: [ConfiguracionModule],
  providers: [
    {
      provide: REDIS_CACHE,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        crearRedis(config, { nombre: 'cache' }),
    },
    CacheService,
  ],
  exports: [REDIS_CACHE, CacheService],
})
export class CacheModule {}
