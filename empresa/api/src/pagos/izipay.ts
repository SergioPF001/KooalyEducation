import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Config } from '../config';

/** API REST V4 de Izipay Perú (formulario incrustado), la misma que usan los colegios. */
const API = 'https://api.micuentaweb.pe/api-payment/V4';
export const ESTATICOS_IZIPAY = 'https://static.micuentaweb.pe';

const log = new Logger('Izipay');

/**
 * Cómo paga este cliente. Con claves de TEST en producción solo entran al
 * formulario las cuentas de prueba; para los demás el pago en línea sigue
 * apagado, porque cualquiera conoce las tarjetas de prueba.
 */
export function modoDePago(
  config: Pick<Config, 'PAGOS_MODO' | 'esProduccion' | 'izipayEnPrueba' | 'cuentasPrueba'>,
  email: string,
): Config['PAGOS_MODO'] {
  if (!config.izipayEnPrueba || !config.esProduccion) return config.PAGOS_MODO;
  return config.cuentasPrueba.includes(email.toLowerCase()) ? 'izipay' : 'inactivo';
}

/** Izipay respondió y dijo que no (a diferencia de no haber podido conectar). */
export class RechazoIzipay extends ServiceUnavailableException {}

/** Lo que Izipay devuelve en `kr-answer` (y en la IPN), en lo que importa aquí. */
export interface RespuestaIzipay {
  orderStatus?: string;
  orderDetails?: { orderId?: string; orderTotalAmount?: number; orderCurrency?: string };
  transactions?: TransaccionIzipay[];
}

export interface TransaccionIzipay {
  uuid?: string;
  status?: string;
  paymentMethodToken?: string;
  transactionDetails?: {
    cardDetails?: { pan?: string; expiryMonth?: number; expiryYear?: number; effectiveBrand?: string };
  };
}

/** Una tarjeta tal como se guarda: el token y lo justo para reconocerla. */
export interface TarjetaIzipay {
  token: string;
  marca: string;
  ultimos4: string;
  venceMes: number | null;
  venceAnio: number | null;
}

const MARCAS: Record<string, string> = {
  VISA: 'Visa',
  VISA_ELECTRON: 'Visa',
  MASTERCARD: 'Mastercard',
  MAESTRO: 'Maestro',
  AMEX: 'American Express',
  AMERICAN_EXPRESS: 'American Express',
  DINERS: 'Diners Club',
  DINERS_CLUB: 'Diners Club',
};

/** La tarjeta registrada en una transacción, si Izipay devolvió su token. */
export function tarjetaDe(t: TransaccionIzipay | undefined): TarjetaIzipay | null {
  const token = t?.paymentMethodToken;
  if (!token || typeof token !== 'string' || token.length > 128) return null;
  const tarjeta = t.transactionDetails?.cardDetails ?? {};
  const digitos = (tarjeta.pan ?? '').replace(/\D/g, '');
  return {
    token,
    marca: MARCAS[(tarjeta.effectiveBrand ?? '').toUpperCase()] ?? (tarjeta.effectiveBrand || 'Tarjeta'),
    ultimos4: digitos.slice(-4) || '••••',
    venceMes: Number(tarjeta.expiryMonth) || null,
    venceAnio: Number(tarjeta.expiryYear) || null,
  };
}

/**
 * Llama a la API REST con el usuario y la contraseña de la tienda de Kooaly
 * (nunca desde el navegador) y devuelve `answer` si la respuesta fue SUCCESS.
 */
export async function llamarIzipay<T extends Record<string, unknown>>(
  config: Config,
  ruta: 'Charge/CreatePayment' | 'Charge/CreateToken' | 'Token/Cancel',
  cuerpo: Record<string, unknown>,
): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${API}/${ruta}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${config.IZIPAY_USUARIO}:${config.IZIPAY_CONTRASENA}`).toString('base64')}`,
      },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ServiceUnavailableException('No pudimos conectar con Izipay. Inténtalo en unos minutos.');
  }
  const datos = (await respuesta.json().catch(() => null)) as {
    status?: string;
    answer?: T & { errorCode?: string; errorMessage?: string };
  } | null;
  if (!respuesta.ok || datos?.status !== 'SUCCESS' || !datos.answer) {
    log.error(
      `${ruta} rechazado: ${datos?.answer?.errorCode ?? respuesta.status} ${datos?.answer?.errorMessage ?? ''}`,
    );
    throw new RechazoIzipay('Izipay no pudo procesar el pedido. Inténtalo en unos minutos.');
  }
  return datos.answer;
}

/** Pide un formToken (para pagar o para registrar una tarjeta). */
export async function formTokenIzipay(
  config: Config,
  ruta: 'Charge/CreatePayment' | 'Charge/CreateToken',
  cuerpo: Record<string, unknown>,
): Promise<string> {
  const answer = await llamarIzipay<{ formToken?: string }>(config, ruta, cuerpo);
  if (!answer.formToken) throw new ServiceUnavailableException('Izipay no devolvió el formulario de pago.');
  return answer.formToken;
}

/**
 * El formToken de un pago. Ofrece guardar la tarjeta solo si la tienda puede
 * cobrarla después; si aun así Izipay lo rechaza, se repite como un pago simple
 * en vez de dejar al cliente sin poder pagar.
 */
export async function formTokenDePago(config: Config, cuerpo: Record<string, unknown>): Promise<string> {
  if (!config.tarjetasGuardadas) return formTokenIzipay(config, 'Charge/CreatePayment', cuerpo);
  try {
    return await formTokenIzipay(config, 'Charge/CreatePayment', {
      ...cuerpo,
      formAction: 'ASK_REGISTER_PAY',
    });
  } catch (e) {
    if (!(e instanceof RechazoIzipay)) throw e;
    log.warn('Izipay no aceptó ofrecer guardar la tarjeta; se pide un pago simple');
    return formTokenIzipay(config, 'Charge/CreatePayment', cuerpo);
  }
}

/** `kr-answer` y `kr-hash` tal como los manda Izipay. */
export function leerRespuesta(cuerpo: Record<string, unknown> | undefined) {
  /* Ruta pública: sin cuerpo, Express deja `undefined` y esto era un 500 que
     cualquiera podía provocar. */
  const crudo = cuerpo?.['kr-answer'];
  const firma = cuerpo?.['kr-hash'];
  const algoritmo = cuerpo?.['kr-hash-algorithm'];
  if (typeof crudo !== 'string' || typeof firma !== 'string')
    throw new BadRequestException('Faltan kr-answer o kr-hash');
  if (crudo.length > 100_000 || !/^[0-9a-fA-F]{64}$/.test(firma)) {
    throw new BadRequestException('Respuesta o firma de Izipay inválida');
  }
  if (algoritmo !== undefined && algoritmo !== 'sha256_hmac')
    throw new BadRequestException('Algoritmo no admitido');
  let respuesta: RespuestaIzipay;
  try {
    respuesta = JSON.parse(crudo) as RespuestaIzipay;
  } catch {
    throw new BadRequestException('kr-answer no es JSON');
  }
  const ordenId = respuesta?.orderDetails?.orderId;
  if (typeof ordenId !== 'string' || ordenId.length > 64)
    throw new BadRequestException('La respuesta no trae una orden válida');
  return { respuesta, crudo, firma };
}

/** HMAC-SHA-256 en hexadecimal sobre `kr-answer`, comparado en tiempo constante. */
export function firmaValida(crudo: string, firma: string, clave: string): boolean {
  if (!clave) return false;
  const esperada = Buffer.from(createHmac('sha256', clave).update(crudo, 'utf8').digest('hex'));
  const recibida = Buffer.from(firma.toLowerCase());
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
