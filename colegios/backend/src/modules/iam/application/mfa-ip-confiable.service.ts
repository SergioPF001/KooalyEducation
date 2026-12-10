import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { DependenciaCaida } from '../../../shared/common/errores/errores-dominio';
import { REDIS_CACHE } from '../../../shared/cache/cache.module';
import { AppConfig } from '../../../shared/config/config.module';

/** Direcciones que ya completaron MFA para una cuenta, sin guardar la IP real. */
@Injectable()
export class MfaIpConfiableService {
  private static readonly TTL_SEGUNDOS = 30 * 24 * 60 * 60;

  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
  ) {}

  async estaVerificada(usuarioId: string, ip: string | null): Promise<boolean> {
    const huella = this.huellaIp(ip);
    if (!huella) return false;
    try {
      const clave = this.clave(usuarioId);
      const conocida = await this.redis.hexists(clave, huella);
      if (conocida)
        await this.redis.expire(clave, MfaIpConfiableService.TTL_SEGUNDOS);
      return conocida === 1;
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  /** Solo se recuerda una IP después de validar correctamente su OTP. */
  async recordar(usuarioId: string, ip: string | null): Promise<void> {
    const huella = this.huellaIp(ip);
    if (!huella) return;
    try {
      const clave = this.clave(usuarioId);
      await this.redis.hset(clave, huella, '1');
      await this.redis.expire(clave, MfaIpConfiableService.TTL_SEGUNDOS);
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  /** Contraseña cambiada = volver a validar todas las ubicaciones. */
  async olvidarTodas(usuarioId: string): Promise<void> {
    try {
      await this.redis.del(this.clave(usuarioId));
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  private clave(usuarioId: string): string {
    return `seguridad:mfa:ips:${usuarioId}`;
  }

  private huellaIp(ip: string | null): string | null {
    const normalizada = ip?.trim().toLowerCase();
    if (!normalizada) return null;
    const sinPrefijoIpv4 = normalizada.startsWith('::ffff:')
      ? normalizada.slice('::ffff:'.length)
      : normalizada;
    const secreto =
      this.config.get('OTP_SECRETO') ?? this.config.get('JWT_SECRETO');
    return createHmac('sha256', secreto)
      .update(`kooaly:mfa-ip:v1:${sinPrefijoIpv4}`)
      .digest('base64url');
  }
}
