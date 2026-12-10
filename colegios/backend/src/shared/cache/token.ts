/**
 * Token del cliente de caché.
 *
 * Vive aparte del módulo a propósito. Si lo declarara `cache.module.ts`, el
 * servicio tendría que importarlo de allí y el módulo importa al servicio: un
 * ciclo entre archivos. Node resuelve esos ciclos dejando `undefined` a medio
 * evaluar, así que `@Inject(REDIS_CACHE)` recibiría `undefined` y Nest fallaría
 * al arrancar con un error que no menciona el ciclo por ningún lado.
 *
 * Un archivo que no importa nada no puede estar a medio evaluar.
 */

/** Cliente de caché. Las colas y el WebSocket usan clientes propios. */
export const REDIS_CACHE = Symbol('REDIS_CACHE');
