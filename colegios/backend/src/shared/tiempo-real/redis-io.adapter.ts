import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { INestApplicationContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { ServerOptions } from 'socket.io';
import type { Redis } from 'ioredis';
import type { IncomingMessage } from 'node:http';
import { AppConfig, crearRedisTiempoReal } from './redis-tiempo-real';
import {
  origenPermitido,
  origenPropioSinCookies,
} from '../seguridad/seguridad-http';

/**
 * Adaptador de Socket.IO respaldado por Redis.
 *
 * Es obligatorio en cuanto hay más de una instancia, y con dos mil usuarios
 * simultáneos las habrá. Sin él, `emit` solo alcanza a los sockets conectados
 * al mismo proceso: el docente califica en la instancia 2, el alumno está
 * conectado a la 3 y el aviso no llega nunca. El fallo es intermitente —depende
 * de a qué instancia repartió el balanceador— y por eso no aparece en
 * desarrollo, donde solo hay un proceso.
 *
 * Con el adaptador, la emisión se propaga por publicación/suscripción y todas
 * las instancias reparten a los suyos.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly log = new Logger('SocketIO');
  private adaptador?: ReturnType<typeof createAdapter>;
  private clientes: Redis[] = [];

  constructor(
    app: INestApplicationContext,
    private readonly config: AppConfig,
  ) {
    super(app);
  }

  /**
   * Necesita dos conexiones: una queda en modo suscripción y ya no admite
   * otros comandos, así que la publicación va por la otra.
   */
  async conectar(): Promise<void> {
    const publicador = crearRedisTiempoReal(this.config, 'ws-pub');
    const suscriptor = publicador.duplicate();

    this.clientes = [publicador, suscriptor];
    this.adaptador = createAdapter(publicador, suscriptor);

    /* El proceso puede reconectar si Redis vuelve, pero el readiness lo deja
       fuera del reparto mientras Redis no responda. Los controles de acceso
       que dependen de Redis no se omiten durante la caída. */
    try {
      await publicador.ping();
      this.log.log(
        'Adaptador de Redis listo · emisión entre instancias activa',
      );
    } catch (error) {
      this.log.error(
        `Redis no responde: el tiempo real solo alcanzará a esta instancia · ${(error as Error).message}`,
      );
    }
  }

  override createIOServer(port: number, options?: ServerOptions): unknown {
    const servidor = super.createIOServer(port, {
      ...options,
      /* Bajo `/api`, igual que la API: la cookie de acceso tiene `path: '/api'`
         y el navegador no la manda a ningún otro camino. En `/socket.io` el
         handshake llegaba sin cookie y el canal en vivo nunca autenticaba.
         Detrás del proxy de la red, además, todo `/api` va al backend. */
      path: '/api/socket.io',
      cors: {
        origin: this.config.origenesCors,
        credentials: true,
      },
      // CORS por sí solo NO valida un upgrade WebSocket.
      allowRequest: (
        req: IncomingMessage,
        aceptar: (error: string | null, permitido: boolean) => void,
      ) => {
        const origen = req.headers.origin;
        aceptar(
          null,
          origenPermitido(origen, this.config.origenesCors) ||
            (!origen && !req.headers.cookie) ||
            /* La app móvil: React Native manda el origen de la propia API. */
            origenPropioSinCookies(
              origen,
              req.headers.host,
              req.headers.cookie,
            ),
        );
      },
      maxHttpBufferSize: 16 * 1024,
      perMessageDeflate: false,
      /* El cliente reconecta con espera creciente y algo de azar: un reinicio
         no debe provocar dos mil reconexiones en el mismo instante. */
      pingInterval: 25_000,
      pingTimeout: 20_000,
      /* Tiempo real real: no se degrada a long polling. Los clientes nativos
         y los navegadores actuales soportan WebSocket. */
      transports: ['websocket'],
    }) as { adapter: (a: unknown) => void };

    if (this.adaptador) servidor.adapter(this.adaptador);
    return servidor;
  }

  async cerrar(): Promise<void> {
    await Promise.allSettled(this.clientes.map((c) => c.quit()));
  }
}
