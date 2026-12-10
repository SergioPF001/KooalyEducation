import { createHmac } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type Redis from 'ioredis';
import { REDIS_CACHE } from '../cache/cache.module';
import { AppConfig } from '../config/config.module';
import type { Actor } from '../autorizacion/actor';

interface PeticionConActor extends Request {
  actor?: Actor;
}

/** GET y HEAD no mutan: navegan bajo el cupo global holgado por IP. */
export function esLectura(contexto: ExecutionContext): boolean {
  const metodo = contexto.switchToHttp().getRequest<Request>().method;
  return metodo === 'GET' || metodo === 'HEAD';
}

/**
 * Segundo cerco después de autenticar: el throttler global protege por IP y
 * este protege por cuenta. Así una sesión válida no puede saturar CPU/RAM
 * repartiendo solicitudes entre varias IP ni una IP compartida castiga a todo
 * un aula. La llave lleva HMAC, nunca el identificador del usuario en Redis.
 *
 * La navegación no se cuenta por identidad: abrir una pantalla son decenas
 * de GET y el tiempo real puede repetirlos. Esas lecturas ya tienen un cupo
 * global alto por IP; aquí se limitan solo las operaciones que cambian datos,
 * que son las que pueden amplificar trabajo de CPU, archivos o transacciones.
 */
@Injectable()
export class LimitePorUsuarioGuard implements CanActivate {
  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    if (contexto.getType() !== 'http') return true;
    const peticion = contexto.switchToHttp().getRequest<PeticionConActor>();
    const usuarioId = peticion.actor?.usuarioId;
    if (!usuarioId || esLectura(contexto)) return true;

    const ventanaMs = this.config.get('THROTTLE_TTL_MS');
    const ahora = Date.now();
    const ventana = Math.floor(ahora / ventanaMs);
    const clave = this.clave(usuarioId, ventana);
    const cantidad = Number(
      await this.redis.eval(
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]) end; return n",
        1,
        clave,
        ventanaMs,
      ),
    );

    const limite = this.config.get('THROTTLE_USUARIO_LIMITE');
    if (cantidad > limite) {
      /* Cuánto falta para que se renueve la ventana: el cliente espera eso y
         reintenta, en vez de mostrar el error de una. */
      const segundos = Math.max(
        1,
        Math.ceil(((ventana + 1) * ventanaMs - ahora) / 1000),
      );
      contexto
        .switchToHttp()
        .getResponse<Response>()
        .setHeader('Retry-After', String(segundos));
      throw new HttpException(
        'Demasiadas solicitudes. Esperá un minuto antes de continuar.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private clave(usuarioId: string, ventana: number): string {
    const huella = createHmac('sha256', this.config.get('JWT_SECRETO'))
      .update(`kooaly:api:usuario:v3:escritura:${usuarioId}:${ventana}`)
      .digest('base64url');
    return `seguridad:api:usuario:${huella}`;
  }
}
