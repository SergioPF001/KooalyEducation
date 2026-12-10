import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CACHE } from '../../../shared/cache/cache.module';
import {
  DatosInvalidos,
  DependenciaCaida,
} from '../../../shared/common/errores/errores-dominio';
import { AppConfig } from '../../../shared/config/config.module';

/**
 * Protección contra bots en el acceso: una prueba de trabajo.
 *
 * Antes de iniciar sesión o pedir un código de recuperación, el cliente pide
 * un desafío y busca el número que, pegado a la sal, da el SHA-256 pedido. A
 * una persona le cuesta medio segundo que no ve —se resuelve mientras escribe
 * la contraseña—; a un script que prueba miles de cuentas le cuesta ese medio
 * segundo por cada intento, y además tiene que ejecutar el cálculo, cosa que
 * la mayoría de las herramientas de relleno de credenciales no hace.
 *
 * Es el esquema de ALTCHA (libre, sin terceros ni cookies): el servidor no
 * guarda nada al emitir —la sal lleva el vencimiento y la firma HMAC impide
 * inventarla— y recuerda en Redis cada desafío usado, para que no sirva dos
 * veces. Se suma a los límites por IP y por cuenta, no los reemplaza.
 */

export interface Desafio {
  algoritmo: 'SHA-256';
  desafio: string;
  maximo: number;
  sal: string;
  firma: string;
}

interface Solucion {
  desafio: string;
  numero: number;
  sal: string;
  firma: string;
}

const VIGENCIA_SEGUNDOS = 10 * 60;
const MOTIVO = { campo: 'desafio' };

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** La solución llega en base64 desde el navegador: se lee sin confiar en nada. */
function leer(carga: unknown): Solucion | null {
  if (typeof carga !== 'string' || carga.length > 2000) return null;
  try {
    const datos: unknown = JSON.parse(Buffer.from(carga, 'base64').toString('utf8'));
    if (!datos || typeof datos !== 'object') return null;
    const { desafio, numero, sal, firma } = datos as Record<string, unknown>;
    if (
      typeof desafio !== 'string' ||
      typeof sal !== 'string' ||
      typeof firma !== 'string' ||
      typeof numero !== 'number' ||
      !Number.isInteger(numero) ||
      numero < 0
    ) {
      return null;
    }
    return { desafio, numero, sal, firma };
  } catch {
    return null;
  }
}

@Injectable()
export class DesafioHumanoService {
  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
  ) {}

  get activo(): boolean {
    return this.config.get('BOTS_DESAFIO_ACTIVO');
  }

  emitir(ahora = Date.now()): Desafio {
    const maximo = this.config.get('BOTS_DESAFIO_DIFICULTAD');
    const expira = Math.floor(ahora / 1000) + VIGENCIA_SEGUNDOS;
    const sal = `${randomBytes(12).toString('hex')}?expira=${expira}`;
    /* El número sale del rango completo: en promedio el cliente prueba la
       mitad antes de dar con él. */
    const numero = Math.floor(Math.random() * (maximo + 1));
    const desafio = sha256(sal + numero);
    return { algoritmo: 'SHA-256', desafio, maximo, sal, firma: this.firmar(desafio) };
  }

  /** Lanza si la solución no es válida, venció o ya se usó. */
  async exigir(carga: unknown, ahora = Date.now()): Promise<void> {
    if (!this.activo) return;

    const solucion = leer(carga);
    if (
      !solucion ||
      !iguales(solucion.firma, this.firmar(solucion.desafio)) ||
      !iguales(sha256(solucion.sal + solucion.numero), solucion.desafio)
    ) {
      throw new DatosInvalidos(
        'No pudimos verificar que seas una persona. Vuelve a intentarlo.',
        MOTIVO,
      );
    }

    const expira = Number(/[?&]expira=(\d+)/.exec(solucion.sal)?.[1]);
    const restante = expira - Math.floor(ahora / 1000);
    if (!Number.isFinite(restante) || restante <= 0) {
      throw new DatosInvalidos('La verificación de seguridad venció. Vuelve a intentarlo.', MOTIVO);
    }

    let nuevo: string | null;
    try {
      nuevo = await this.redis.set(
        `desafio-humano:${solucion.desafio}`,
        '1',
        'EX',
        restante,
        'NX',
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
    if (nuevo !== 'OK') {
      throw new DatosInvalidos('La verificación de seguridad ya se usó. Vuelve a intentarlo.', MOTIVO);
    }
  }

  private firmar(desafio: string): string {
    const raiz = this.config.get('SECRETOS_CLAVE') ?? this.config.get('JWT_SECRETO');
    return createHmac('sha256', `kooaly:desafio-humano:v1:${raiz}`).update(desafio).digest('hex');
  }
}
