import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import {
  DependenciaCaida,
  NoAutorizado,
} from '../../../shared/common/errores/errores-dominio';
import { REDIS_CACHE } from '../../../shared/cache/cache.module';
import { AppConfig } from '../../../shared/config/config.module';

/**
 * Contador distribuido de intentos de inicio de sesión.
 *
 * No se guarda en Postgres porque son datos efímeros y de gran volumen. Redis
 * mantiene el mismo límite cuando hay varias instancias de la API detrás de
 * un balanceador. Las claves se derivan con HMAC: ni correos ni IPs aparecen
 * en Redis, sus copias de respaldo o sus herramientas de observación.
 */
@Injectable()
export class ProteccionInicioSesionService {
  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
  ) {}

  /**
   * Rechaza antes de calcular Argon2 si la cuenta o el origen ya agotaron sus
   * intentos.
   *
   * Dice que es un bloqueo y cuánto falta, no «contraseña incorrecta»: con el
   * mensaje de siempre, quien escribía bien su contraseña nueva durante un
   * bloqueo creía que no se había guardado. No revela si la cuenta existe: un
   * correo inventado se bloquea igual, porque sus fallos cuentan igual.
   */
  async exigirNoBloqueado(email: string, ip: string | null): Promise<void> {
    try {
      const restantes = await Promise.all(
        this.claves(email, ip).map((clave) =>
          this.redis.pttl(`${clave}:bloqueo`),
        ),
      );
      /* -2: no hay bloqueo. -1: hay uno sin vencimiento, que no debería
         existir; ante la duda, cuenta como bloqueo, como contaba antes. */
      if (restantes.some((ms) => ms > 0 || ms === -1)) {
        const minutos = Math.ceil(Math.max(...restantes) / 60_000);
        throw new NoAutorizado(
          minutos > 0
            ? `Demasiados intentos fallidos. Vuelve a intentarlo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`
            : 'Demasiados intentos fallidos. Vuelve a intentarlo en unos minutos.',
        );
      }
    } catch (error) {
      if (error instanceof NoAutorizado) throw error;
      throw new DependenciaCaida('Redis', error);
    }
  }

  /** Cuenta y bloquea atómicamente cada cuenta y cada origen por separado. */
  async registrarFallo(email: string, ip: string | null): Promise<void> {
    try {
      await Promise.all(
        this.claves(email, ip).map((clave) =>
          this.redis.eval(
            LUA_REGISTRAR_FALLO,
            3,
            `${clave}:intentos`,
            `${clave}:bloqueo`,
            `${clave}:escalada`,
            Math.min(5, this.config.get('LOGIN_INTENTOS_MAXIMOS')),
            this.config.get('LOGIN_VENTANA_SEGUNDOS'),
            Math.min(3600, this.config.get('LOGIN_BLOQUEO_SEGUNDOS')),
            3600,
            86400,
          ),
        ),
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  /** Una cuenta válida no permite borrar el contador de ataques contra otras. */
  async limpiarFallos(email: string, _ip: string | null): Promise<void> {
    void _ip; // Compatibilidad del contrato: un éxito no borra los fallos del origen.
    try {
      const clave = this.clave('cuenta', email.trim().toLowerCase());
      await this.redis.del(`${clave}:intentos`, `${clave}:escalada`);
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  private claves(email: string, ip: string | null): string[] {
    const origen =
      ip
        ?.trim()
        .toLowerCase()
        .replace(/^::ffff:/, '') || 'sin-ip';
    return [
      this.clave('cuenta', email.trim().toLowerCase()),
      this.clave('ip', origen),
    ];
  }

  private clave(tipo: 'cuenta' | 'ip', valor: string): string {
    const huella = createHmac('sha256', this.config.get('JWT_SECRETO'))
      .update(`kooaly:login:v2:${tipo}:${valor}`)
      .digest('base64url');
    // Cada contador, bloqueo e historial comparte slot en Redis Cluster.
    return `seguridad:login:{${tipo}:${huella}}`;
  }
}

const LUA_REGISTRAR_FALLO = `
if redis.call('EXISTS', KEYS[2]) == 1 then return 0 end
local intentos = redis.call('INCR', KEYS[1])
if intentos == 1 then redis.call('EXPIRE', KEYS[1], ARGV[2]) end
if intentos < tonumber(ARGV[1]) then return 0 end
local escalada = redis.call('INCR', KEYS[3])
redis.call('EXPIRE', KEYS[3], ARGV[5])
local segundos = math.min(tonumber(ARGV[4]), tonumber(ARGV[3]) * 2 ^ math.min(escalada - 1, 16))
redis.call('SET', KEYS[2], '1', 'EX', segundos)
redis.call('DEL', KEYS[1])
return segundos`;
