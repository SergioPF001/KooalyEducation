import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { exigirAcceso, registrarActividad } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { SuscripcionesService } from '../suscripciones/suscripciones.service';

/** Formulario incrustado V4 de Izipay Perú (el mismo producto que usan los colegios). */
const API_IZIPAY = 'https://api.micuentaweb.pe/api-payment/V4/Charge/CreatePayment';
const ESTATICOS_IZIPAY = 'https://static.micuentaweb.pe';
/** Un formToken de Izipay vive unos 15 minutos: antes de eso se reutiliza. */
const MINUTOS_TOKEN = 14;

type EstadoOrden = 'pendiente' | 'pagado' | 'rechazado';

interface Orden {
  id: string;
  cobro_id: string;
  orden_id: string;
  monto: number;
  estado: EstadoOrden;
  solicitado_por: string;
  cliente_id: string;
}

interface RespuestaIzipay {
  orderStatus?: string;
  orderDetails?: { orderId?: string; orderTotalAmount?: number; orderCurrency?: string };
  transactions?: { uuid?: string }[];
}

export type OrdenParaPagar =
  | { modo: 'simulado'; cobroId: string; monto: number; concepto: string }
  | {
      modo: 'izipay';
      cobroId: string;
      monto: number;
      concepto: string;
      ordenId: string;
      formToken: string;
      clavePublica: string;
      endpoint: string;
    };

/**
 * Pagos de suscripciones con la cuenta de Izipay de Kooaly.
 *
 * Como en los portales de colegios: el servidor pide el `formToken` (la
 * contraseña REST nunca sale de aquí), el navegador pinta el formulario, y el
 * resultado llega firmado por dos vías —retorno del navegador (clave HMAC) e
 * IPN (contraseña)—. Cualquiera de las dos registra el pago; la segunda no lo
 * duplica.
 */
@Injectable()
export class PagosService {
  private readonly log = new Logger('Pagos');

  constructor(
    private readonly bd: Bd,
    private readonly suscripciones: SuscripcionesService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  get modo() {
    return this.config.PAGOS_MODO;
  }

  get urlIpn() {
    return `${this.config.URL_API_PUBLICA.replace(/\/$/, '')}/api/v1/pagos/izipay/ipn`;
  }

  async crearOrden(cobroId: string, usuario: Usuario): Promise<OrdenParaPagar> {
    const cobro = await this.suscripciones.cobro(cobroId);
    exigirAcceso(cobro.cliente_id, usuario, 'el cobro');
    if (cobro.cliente_id !== usuario.id) throw new ConflictException('Solo el cliente paga su suscripción');
    if (cobro.estado !== 'pendiente') throw new ConflictException('Ese cobro ya no está pendiente');
    const base = { cobroId: cobro.id, monto: cobro.monto, concepto: cobro.concepto };
    if (this.config.PAGOS_MODO === 'simulado') return { modo: 'simulado', ...base };

    const previa = await this.bd.uno<{ orden_id: string; form_token: string }>(
      `SELECT orden_id, form_token FROM ordenes_pago
        WHERE cobro_id = $1 AND estado = 'pendiente' AND form_token IS NOT NULL
          AND creado_en > now() - make_interval(mins => $2)
        ORDER BY creado_en DESC LIMIT 1`,
      [cobro.id, MINUTOS_TOKEN],
    );
    const publico = { clavePublica: this.config.IZIPAY_CLAVE_PUBLICA!, endpoint: ESTATICOS_IZIPAY };
    if (previa)
      return { modo: 'izipay', ...base, ordenId: previa.orden_id, formToken: previa.form_token, ...publico };

    const ordenId = randomUUID();
    const formToken = await this.pedirFormToken({
      amount: Math.round(cobro.monto * 100),
      currency: 'PEN',
      orderId: ordenId,
      customer: { email: usuario.email, reference: cobro.suscripcion_id },
    });
    await this.bd.ejecutar(
      `INSERT INTO ordenes_pago (cobro_id, orden_id, monto, form_token, solicitado_por)
       VALUES ($1, $2, $3, $4, $5)`,
      [cobro.id, ordenId, cobro.monto, formToken, usuario.id],
    );
    return { modo: 'izipay', ...base, ordenId, formToken, ...publico };
  }

  /** Solo en desarrollo (`PAGOS_MODO=simulado`): confirma el pago sin cobrar. */
  async simular(cobroId: string, usuario: Usuario) {
    if (this.config.PAGOS_MODO !== 'simulado' || this.config.esProduccion) {
      throw new NotFoundException('No disponible');
    }
    const cobro = await this.suscripciones.cobro(cobroId);
    exigirAcceso(cobro.cliente_id, usuario, 'el cobro');
    const r = await this.bd.transaccion((tx) =>
      this.suscripciones.registrarPago(tx, cobro.id, {
        metodo: 'simulado',
        referencia: `prueba-${Date.now()}`,
        registradoPor: usuario.id,
      }),
    );
    r.avisar();
    return { estado: 'pagado' as const };
  }

  async retorno(cuerpo: Record<string, unknown>, usuario: Usuario): Promise<{ estado: EstadoOrden }> {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    const orden = await this.orden(respuesta);
    exigirAcceso(orden.cliente_id, usuario, 'la orden');
    if (!firmaValida(crudo, firma, this.config.IZIPAY_CLAVE_HMAC ?? '')) {
      throw new BadRequestException('Firma de Izipay inválida');
    }
    return { estado: await this.aplicar(orden, respuesta) };
  }

  /** La IPN llega sin sesión: la firma con la contraseña REST es lo único que la autentica. */
  async ipn(cuerpo: Record<string, unknown>): Promise<void> {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    const orden = await this.orden(respuesta);
    if (!firmaValida(crudo, firma, this.config.IZIPAY_CONTRASENA ?? '')) {
      this.log.warn(`IPN con firma inválida para la orden ${orden.orden_id}`);
      throw new BadRequestException('Firma de Izipay inválida');
    }
    await this.aplicar(orden, respuesta);
  }

  async estado(ordenId: string, usuario: Usuario): Promise<{ estado: EstadoOrden }> {
    const orden = await this.bd.uno<{ estado: EstadoOrden; cliente_id: string }>(
      `SELECT o.estado, s.cliente_id FROM ordenes_pago o
         JOIN cobros c ON c.id = o.cobro_id JOIN suscripciones s ON s.id = c.suscripcion_id
        WHERE o.orden_id = $1`,
      [ordenId],
    );
    if (!orden) throw new NotFoundException('No encontramos la orden');
    exigirAcceso(orden.cliente_id, usuario, 'la orden');
    return { estado: orden.estado };
  }

  private async orden(respuesta: RespuestaIzipay): Promise<Orden> {
    const orden = await this.bd.uno<Orden>(
      `SELECT o.id, o.cobro_id, o.orden_id, o.monto, o.estado, o.solicitado_por, s.cliente_id
         FROM ordenes_pago o
         JOIN cobros c ON c.id = o.cobro_id JOIN suscripciones s ON s.id = c.suscripcion_id
        WHERE o.orden_id = $1`,
      [respuesta.orderDetails?.orderId],
    );
    if (!orden) throw new NotFoundException('No encontramos la orden de pago');
    return orden;
  }

  private async aplicar(orden: Orden, respuesta: RespuestaIzipay): Promise<EstadoOrden> {
    const transaccion = respuesta.transactions?.[0]?.uuid;
    const resumen = {
      orderStatus: respuesta.orderStatus,
      orderDetails: respuesta.orderDetails,
      transactions: transaccion ? [{ uuid: transaccion }] : [],
    };
    const r = await this.bd.transaccion(async (tx): Promise<{ estado: EstadoOrden; avisar: () => void }> => {
      const actual = await tx.uno<{ estado: EstadoOrden }>(
        `SELECT estado FROM ordenes_pago WHERE id = $1 FOR UPDATE`,
        [orden.id],
      );
      if (actual?.estado === 'pagado') return { estado: 'pagado' as const, avisar: () => undefined };

      if (respuesta.orderStatus === 'UNPAID') {
        await tx.ejecutar(
          `UPDATE ordenes_pago SET estado = 'rechazado', transaccion_id = $2, respuesta = $3, form_token = NULL,
                  actualizado_en = now() WHERE id = $1 AND estado = 'pendiente'`,
          [orden.id, transaccion ?? null, resumen],
        );
        return { estado: 'rechazado' as const, avisar: () => undefined };
      }
      if (respuesta.orderStatus !== 'PAID') return { estado: 'pendiente' as const, avisar: () => undefined };

      /* Lo cobrado tiene que ser exactamente lo pedido: si no, no se registra
         nada y lo revisa una persona. */
      const centimos = Math.round(orden.monto * 100);
      if (
        respuesta.orderDetails?.orderTotalAmount !== centimos ||
        respuesta.orderDetails?.orderCurrency !== 'PEN'
      ) {
        this.log.error(
          `Orden ${orden.orden_id}: Izipay informó ${respuesta.orderDetails?.orderTotalAmount} ${respuesta.orderDetails?.orderCurrency}, se esperaba ${centimos} PEN`,
        );
        throw new ConflictException('El importe cobrado no coincide con la orden');
      }
      if (!transaccion || typeof transaccion !== 'string' || transaccion.length > 64) {
        throw new BadRequestException('La confirmación no trae una transacción válida');
      }
      await tx.ejecutar(
        `UPDATE ordenes_pago SET estado = 'pagado', transaccion_id = $2, respuesta = $3, form_token = NULL,
                actualizado_en = now() WHERE id = $1`,
        [orden.id, transaccion, resumen],
      );
      const pago = await this.suscripciones.registrarPago(tx, orden.cobro_id, {
        metodo: 'izipay',
        referencia: transaccion,
        registradoPor: orden.solicitado_por,
      });
      if (pago.estado === 'ya_pagado') {
        // Dos órdenes cobradas para el mismo cobro: hay que devolver una.
        this.log.error(
          `Cobro ${orden.cobro_id} pagado dos veces (orden ${orden.orden_id}): requiere devolución`,
        );
        const cobro = await tx.uno<{ suscripcion_id: string }>(
          `SELECT suscripcion_id FROM cobros WHERE id = $1`,
          [orden.cobro_id],
        );
        await registrarActividad(tx, {
          suscripcionId: cobro?.suscripcion_id,
          tipo: 'pago_duplicado',
          texto: `Pago duplicado con Izipay (transacción ${transaccion}): revisar y devolver`,
        });
      }
      return { estado: 'pagado' as const, avisar: pago.avisar };
    });
    r.avisar();
    return r.estado;
  }

  private async pedirFormToken(cuerpo: Record<string, unknown>): Promise<string> {
    let respuesta: Response;
    try {
      respuesta = await fetch(API_IZIPAY, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(`${this.config.IZIPAY_USUARIO}:${this.config.IZIPAY_CONTRASENA}`).toString('base64')}`,
        },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new ServiceUnavailableException('No pudimos conectar con Izipay. Inténtalo en unos minutos.');
    }
    const datos = (await respuesta.json().catch(() => null)) as {
      status?: string;
      answer?: { formToken?: string; errorCode?: string; errorMessage?: string };
    } | null;
    if (!respuesta.ok || datos?.status !== 'SUCCESS' || !datos.answer?.formToken) {
      this.log.error(
        `CreatePayment rechazado: ${datos?.answer?.errorCode ?? respuesta.status} ${datos?.answer?.errorMessage ?? ''}`,
      );
      throw new ServiceUnavailableException('Izipay no pudo preparar el pago. Inténtalo en unos minutos.');
    }
    return datos.answer.formToken;
  }
}

/** `kr-answer` y `kr-hash` tal como los manda Izipay. */
export function leerRespuesta(cuerpo: Record<string, unknown>) {
  const crudo = cuerpo['kr-answer'];
  const firma = cuerpo['kr-hash'];
  const algoritmo = cuerpo['kr-hash-algorithm'];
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
