import {
  Controller,
  Get,
  Inject,
  Module,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type Redis from 'ioredis';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';
import { REDIS_CACHE } from '../cache/token';
import { CacheService } from '../cache/cache.service';
import { Publico, Roles } from '../autorizacion/decoradores';

interface EstadoDependencia {
  estado: 'ok' | 'caido';
  latenciaMs?: number;
  error?: string;
}

/**
 * Sondas de salud y métricas.
 *
 * Separa dos preguntas que el balanceador hace por motivos distintos: si el
 * proceso está vivo (`/salud/vivo`) y si está en condiciones de recibir
 * tráfico (`/salud/listo`). Confundirlas hace que un fallo de base reinicie
 * instancias en bucle en lugar de sacarlas del reparto.
 */
/*
 * Abierto a propósito: quien pregunta es el balanceador o el orquestador, y no
 * tiene con qué autenticarse. Una sonda tras el guarda responde 401 tanto si
 * la instancia está sana como si está muerta, que es lo contrario de lo que
 * hace falta. No expone nada: latencias y tasas de acierto de caché.
 */
@ApiExcludeController()
@Controller('salud')
export class SaludController {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly cache: CacheService,
    @Inject(REDIS_CACHE) private readonly redis: Redis,
  ) {}

  /** ¿El proceso responde? Si esto falla, hay que reiniciar. */
  @Get('vivo')
  @Publico()
  vivo(): { estado: 'ok'; enPieSegundos: number } {
    return { estado: 'ok', enPieSegundos: Math.round(process.uptime()) };
  }

  /**
   * PostgreSQL y Redis son obligatorios: Redis coordina el bloqueo de acceso,
   * los OTP y los límites entre instancias. No se omiten esos controles si cae.
   */
  @Get('listo')
  @Publico()
  async listo(): Promise<{
    estado: 'ok' | 'degradado' | 'caido';
    postgres: EstadoDependencia;
    redis: EstadoDependencia;
  }> {
    const [postgres, redis] = await Promise.all([
      this.probarPostgres(),
      this.probarRedis(),
    ]);

    const estado =
      postgres.estado === 'caido'
        ? 'caido'
        : redis.estado === 'caido'
          ? 'degradado'
          : 'ok';

    if (estado !== 'ok')
      throw new ServiceUnavailableException('Dependencias no disponibles');
    return { estado, postgres, redis };
  }

  /** Acierto de caché por familia. Una por debajo del 80 % sobra o está mal invalidada. */
  @Get('metricas/cache')
  @Roles('admin')
  metricasCache(): Record<
    string,
    { aciertos: number; fallos: number; tasa: number }
  > {
    return this.cache.instantaneaMetricas();
  }

  private async probarPostgres(): Promise<EstadoDependencia> {
    const inicio = Date.now();
    try {
      await this.bd.consultar('SELECT 1');
      return { estado: 'ok', latenciaMs: Date.now() - inicio };
    } catch {
      return { estado: 'caido' };
    }
  }

  private async probarRedis(): Promise<EstadoDependencia> {
    const inicio = Date.now();
    try {
      await this.redis.ping();
      return { estado: 'ok', latenciaMs: Date.now() - inicio };
    } catch {
      return { estado: 'caido' };
    }
  }
}

@Module({ controllers: [SaludController] })
export class SaludModule {}
