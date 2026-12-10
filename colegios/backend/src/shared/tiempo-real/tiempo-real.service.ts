import { Inject, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import type Redis from 'ioredis';
import { z } from 'zod';
import { AppConfig } from '../config/config.module';
import type { Actor } from '../autorizacion/actor';
import { tieneAccesoAdministrativo } from '../autorizacion/actor';
import { AlcanceService } from '../autorizacion/alcance.service';
import { ServicioSesionSegura } from '../autorizacion/servicio-sesion-segura';
import { REDIS_CACHE } from '../cache/token';
import {
  origenPermitido,
  origenPropioSinCookies,
} from '../seguridad/seguridad-http';

/**
 * El socket ya pasó la autenticación del handshake y trae el actor consigo.
 *
 * Se fija `SocketData` por el genérico y no intersecando `Socket & {data:
 * ...}`: el `data` de `Socket` ya es `any` por defecto, y `any` intersecado
 * con cualquier cosa vuelve a colapsar en `any` —la intersección no lo
 * hubiera afinado—.
 */
type SocketAutenticado = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  { actor: Actor; token: string; expira: number }
>;

/**
 * Salas del canal en vivo.
 *
 * El reparto va por sala y no por socket: un mismo usuario puede tener el
 * portal abierto en el móvil y en el navegador, y los dos deben enterarse.
 */
export const SALA = {
  usuario: (usuarioId: string) => `usuario:${usuarioId}`,
  administracion: (institucionId: string) => `administracion:${institucionId}`,
  /** Todas las cuentas conectadas del colegio: para lo que cambia a todos. */
  institucion: (institucionId: string) => `institucion:${institucionId}`,
  aula: (aulaId: string) => `aula:${aulaId}`,
  asignacion: (asignacionId: string) => `asignacion:${asignacionId}`,
  conversacion: (conversacionId: string) => `conversacion:${conversacionId}`,
} as const;

/**
 * Emisor del canal en vivo.
 *
 * Es la única puerta por la que sale algo hacia los portales conectados, y la
 * usa el despachador al procesar un evento. Nadie emite desde un caso de uso:
 * si lo hiciera, el aviso saldría antes de que la transacción confirme y podría
 * anunciar algo que aún puede deshacerse.
 *
 * La entrega es de mejor esfuerzo: quien no esté conectado se enterará por su
 * bandeja al abrir el portal. Vista y aviso salen de la misma tabla, así que
 * nunca se contradicen.
 */
@Injectable()
@WebSocketGateway({ namespace: '/tiempo-real' })
export class TiempoRealService implements OnGatewayInit, OnGatewayConnection {
  private readonly log = new Logger('TiempoReal');

  @WebSocketServer()
  private servidor!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly alcance: AlcanceService,
    private readonly sesiones: ServicioSesionSegura,
    @Inject(REDIS_CACHE) private readonly redis: Redis,
  ) {}

  /**
   * Autentica el socket antes de que `handleConnection` corra.
   *
   * Va en un middleware y no en `handleConnection` porque un middleware que
   * llama a `next(error)` corta la conexión con un `connect_error` limpio en
   * el cliente; dejarlo entrar y desconectarlo después deja una conexión a
   * medio abrir que el cliente puede interpretar como éxito por un instante.
   */
  afterInit(servidor: Server): void {
    servidor.use((socket: Socket, next: (error?: Error) => void) => {
      void (async () => {
        const token =
          this.tokenDeCookies(socket.handshake.headers.cookie) ??
          (socket.handshake.auth?.token as string | undefined);
        const origen = socket.handshake.headers.origin;
        if (
          typeof token !== 'string' ||
          token.length > 8192 ||
          (origen !== undefined &&
            !origenPermitido(origen, this.config.origenesCors) &&
            !origenPropioSinCookies(
              origen,
              socket.handshake.headers.host,
              socket.handshake.headers.cookie,
            )) ||
          (!origen && socket.handshake.headers.cookie)
        ) {
          next(new Error('No autorizado'));
          return;
        }

        try {
          const actor = await this.sesiones.verificar(token);
          const carga = this.jwt.decode<{ exp: number }>(token);
          (socket as SocketAutenticado).data = {
            actor,
            token,
            expira: carga.exp * 1000,
          };
          next();
        } catch {
          next(new Error('No autorizado'));
        }
      })();
    });
  }

  /** Cada usuario tiene su sala propia: ahí llegan sus avisos y mensajes. */
  handleConnection(client: SocketAutenticado): void {
    void client.join(SALA.usuario(client.data.actor.usuarioId));
    void client.join(SALA.institucion(client.data.actor.institucionId));
    if (tieneAccesoAdministrativo(client.data.actor))
      void client.join(SALA.administracion(client.data.actor.institucionId));

    const vencimiento = setTimeout(
      () => {
        client.emit('sesion:renovar', {});
        client.disconnect(true);
      },
      Math.max(0, client.data.expira - Date.now()),
    );
    vencimiento.unref();
    let verificando = false;
    const vigencia = setInterval(() => {
      if (verificando) return;
      verificando = true;
      void this.revalidarSalas(client)
        .catch(() => {
          client.emit('sesion:cerrar', {});
          client.disconnect(true);
        })
        .finally(() => {
          verificando = false;
        });
    }, 30_000);
    vigencia.unref();
    client.once('disconnect', () => {
      clearTimeout(vencimiento);
      clearInterval(vigencia);
    });
  }

  /** Renueva permisos y pertenencia: una sala autorizada ayer no lo es siempre. */
  private async revalidarSalas(client: SocketAutenticado): Promise<void> {
    client.data.actor = await this.sesiones.verificar(client.data.token);
    const actor = client.data.actor;
    if (!tieneAccesoAdministrativo(actor))
      await client.leave(SALA.administracion(actor.institucionId));
    for (const sala of client.rooms) {
      const [tipo, id] = sala.split(':');
      if (!['asignacion', 'aula', 'conversacion'].includes(tipo)) continue;
      try {
        await this.exigirSala(actor, tipo, id);
      } catch {
        await client.leave(sala);
      }
    }
  }

  private exigirSala(actor: Actor, tipo: string, id: string): Promise<void> {
    if (tipo === 'asignacion')
      return this.alcance.exigirAccesoAsignacion(actor, id);
    if (tipo === 'aula') return this.alcance.exigirAccesoAula(actor, id);
    return this.alcance.exigirAccesoConversacion(actor, id);
  }

  private async unirse(
    client: SocketAutenticado,
    tipo: 'asignacion' | 'aula' | 'conversacion',
    id: unknown,
  ): Promise<{ ok: boolean; error?: string }> {
    if (!z.uuid().safeParse(id).success)
      return { ok: false, error: 'Identificador no válido' };
    try {
      const cuenta = await this.redis.eval(
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
        1,
        `seguridad:ws:${client.data.actor.usuarioId}`,
      );
      if (Number(cuenta) > 120 || client.rooms.size >= 64)
        return { ok: false, error: 'Límite de suscripciones alcanzado' };
      client.data.actor = await this.sesiones.verificar(client.data.token);
      await this.exigirSala(client.data.actor, tipo, id as string);
      await client.join(`${tipo}:${id as string}`);
      return { ok: true };
    } catch {
      // Sin filtración de consultas internas, existencia del recurso ni permisos ajenos.
      return { ok: false, error: 'No se pudo autorizar la suscripción' };
    }
  }

  /**
   * El cliente pide entrar a la sala de una asignación para enterarse en
   * vivo de sus cambios de material. Se comprueba el acceso real —docente que
   * la dicta, alumno matriculado, su apoderado, o admin— antes de unirlo: sin
   * esto, adivinar un identificador bastaría para espiar los cambios de una
   * clase ajena.
   */
  @SubscribeMessage('unirse:asignacion')
  async unirseAsignacion(
    @ConnectedSocket() client: SocketAutenticado,
    @MessageBody() datos: { asignacionId?: string },
  ): Promise<{ ok: boolean; error?: string }> {
    return this.unirse(client, 'asignacion', datos?.asignacionId);
  }

  /**
   * El cliente pide entrar a la sala de un aula para enterarse en vivo de los
   * cambios de su foro. Mismo criterio que `unirse:asignacion`: se comprueba
   * el acceso real —docente tutor del aula o alumno matriculado; sin
   * apoderado, el foro por aula no lo incluye— antes de unirlo.
   */
  @SubscribeMessage('unirse:aula')
  async unirseAula(
    @ConnectedSocket() client: SocketAutenticado,
    @MessageBody() datos: { aulaId?: string },
  ): Promise<{ ok: boolean; error?: string }> {
    return this.unirse(client, 'aula', datos?.aulaId);
  }

  /**
   * El cliente pide entrar a la sala de una conversación para enterarse en
   * vivo de sus mensajes. Se comprueba que sea participante antes de unirlo:
   * sin esto, adivinar un identificador bastaría para espiar un chat ajeno.
   */
  @SubscribeMessage('unirse:conversacion')
  async unirseConversacion(
    @ConnectedSocket() client: SocketAutenticado,
    @MessageBody() datos: { conversacionId?: string },
  ): Promise<{ ok: boolean; error?: string }> {
    return this.unirse(client, 'conversacion', datos?.conversacionId);
  }

  /** Emite a una sala. El adaptador de Redis lo propaga a las demás instancias. */
  emitir(sala: string, evento: string, carga: unknown): void {
    if (!this.servidor) {
      this.log.warn(`Sin servidor todavía; se descarta ${evento} para ${sala}`);
      return;
    }
    this.servidor.to(sala).emit(evento, carga);
  }

  /** Emite lo mismo a varias salas en una sola llamada. */
  emitirAVarias(
    salas: readonly string[],
    evento: string,
    carga: unknown,
  ): void {
    if (salas.length === 0 || !this.servidor) return;
    this.servidor.to([...salas]).emit(evento, carga);
  }

  /** Lee solo la cookie de acceso; no usa un parser HTTP en el handshake WS. */
  private tokenDeCookies(cabecera: string | undefined): string | undefined {
    if (!cabecera) return undefined;
    const parte = cabecera
      .split(';')
      .map((valor) => valor.trim())
      .find((valor) => valor.startsWith('kooaly_at='));
    if (!parte) return undefined;
    try {
      return decodeURIComponent(parte.slice('kooaly_at='.length));
    } catch {
      return undefined;
    }
  }
}
