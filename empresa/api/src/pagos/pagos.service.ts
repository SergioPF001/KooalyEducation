import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { comoSistema } from '../bd/contexto';
import { exigirAcceso, registrarActividad } from '../comun/comun';
import { notificar } from '../notificaciones/notificaciones';
import { CONFIG, type Config } from '../config';
import { SuscripcionesService } from '../suscripciones/suscripciones.service';
import {
  ESTATICOS_IZIPAY,
  firmaValida,
  formTokenDePago,
  formTokenIzipay,
  leerRespuesta,
  modoDePago,
  tarjetaDe,
  type RespuestaIzipay,
} from './izipay';
import { MetodosPagoService } from './metodos-pago';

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
  metodo_pago_id: string | null;
}

export type OrdenParaPagar =
  | { modo: 'simulado' | 'inactivo'; cobroId: string; monto: number; concepto: string }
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
    private readonly metodos: MetodosPagoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  get modo() {
    return this.config.PAGOS_MODO;
  }

  /** Claves de TEST cargadas, y quién puede usarlas en producción. */
  get prueba() {
    return this.config.izipayEnPrueba ? { cuentas: this.config.cuentasPrueba } : null;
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
    const modo = modoDePago(this.config, usuario.email);
    if (modo !== 'izipay') return { modo, ...base };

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
    const formToken = await formTokenDePago(this.config, {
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

  /**
   * Pagar con una tarjeta guardada. Con Izipay se abre el formulario ya con la
   * tarjeta elegida (el cliente solo confirma); en modo simulado se registra
   * el pago al instante.
   */
  async pagarConTarjeta(
    cobroId: string,
    usuario: Usuario,
    metodoId: string,
  ): Promise<OrdenParaPagar | { estado: 'pagado' }> {
    const cobro = await this.suscripciones.cobro(cobroId);
    if (cobro.cliente_id !== usuario.id) throw new NotFoundException('No encontramos el cobro');
    if (cobro.estado !== 'pendiente') throw new ConflictException('Ese cobro ya no está pendiente');
    if (modoDePago(this.config, usuario.email) === 'inactivo')
      throw new ConflictException('El pago en línea todavía no está disponible');
    if (!this.config.tarjetasGuardadas)
      throw new ConflictException('Por ahora no se puede pagar con una tarjeta guardada: escribe sus datos');
    const tarjeta = await this.metodos.propia(metodoId, usuario.id);
    if (this.config.PAGOS_MODO === 'simulado') {
      if (this.config.esProduccion) throw new NotFoundException('No disponible');
      const r = await comoSistema(() =>
        this.bd.transaccion((tx) =>
          this.suscripciones.registrarPago(tx, cobro.id, {
            metodo: 'simulado',
            referencia: `${tarjeta.marca} •••• ${tarjeta.ultimos4}`,
            registradoPor: usuario.id,
          }),
        ),
      );
      r.avisar();
      return { estado: 'pagado' };
    }
    if (tarjeta.proveedor !== 'izipay')
      throw new ConflictException('Esa tarjeta no sirve con la pasarela actual');
    const ordenId = randomUUID();
    const formToken = await formTokenIzipay(this.config, 'Charge/CreatePayment', {
      amount: Math.round(cobro.monto * 100),
      currency: 'PEN',
      orderId: ordenId,
      customer: { email: usuario.email, reference: cobro.suscripcion_id },
      paymentMethodToken: tarjeta.token,
    });
    await this.bd.ejecutar(
      `INSERT INTO ordenes_pago (cobro_id, orden_id, monto, form_token, solicitado_por, metodo_pago_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [cobro.id, ordenId, cobro.monto, formToken, usuario.id, tarjeta.id],
    );
    return {
      modo: 'izipay',
      cobroId: cobro.id,
      monto: cobro.monto,
      concepto: cobro.concepto,
      ordenId,
      formToken,
      clavePublica: this.config.IZIPAY_CLAVE_PUBLICA!,
      endpoint: ESTATICOS_IZIPAY,
    };
  }

  /** Solo en desarrollo (`PAGOS_MODO=simulado`): confirma el pago sin cobrar. */
  async simular(cobroId: string, usuario: Usuario) {
    if (this.config.PAGOS_MODO !== 'simulado' || this.config.esProduccion) {
      throw new NotFoundException('No disponible');
    }
    const cobro = await this.suscripciones.cobro(cobroId);
    exigirAcceso(cobro.cliente_id, usuario, 'el cobro');
    const r = await comoSistema(() =>
      this.bd.transaccion((tx) =>
        this.suscripciones.registrarPago(tx, cobro.id, {
          metodo: 'simulado',
          referencia: `prueba-${Date.now()}`,
          registradoPor: usuario.id,
        }),
      ),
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
    // Lo que autoriza a dar el cobro por pagado es la firma de Izipay, no la sesión del cliente.
    return { estado: await comoSistema(() => this.aplicar(orden, respuesta)) };
  }

  /** La IPN llega sin sesión: la firma con la contraseña REST es lo único que la autentica. */
  ipn(cuerpo: Record<string, unknown>): Promise<void> {
    return comoSistema(() => this.atenderIpn(cuerpo));
  }

  private async atenderIpn(cuerpo: Record<string, unknown>): Promise<void> {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    // La misma URL recibe también los registros de tarjetas sin pago.
    if (await this.metodos.notificacionRegistro(respuesta, crudo, firma)) return;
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
      `SELECT o.id, o.cobro_id, o.orden_id, o.monto, o.estado, o.solicitado_por, o.metodo_pago_id, s.cliente_id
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
      /* El equipo anuló el cobro mientras el cliente tenía el formulario
         abierto: el dinero entró, pero ya no hay qué pagar. No se da nada por
         pagado; el equipo lo resuelve. */
      const cobrado = await tx.uno<{ estado: string; suscripcion_id: string; nombre_institucion: string }>(
        `SELECT c.estado, c.suscripcion_id, s.nombre_institucion
           FROM cobros c JOIN suscripciones s ON s.id = c.suscripcion_id WHERE c.id = $1`,
        [orden.cobro_id],
      );
      if (cobrado?.estado === 'anulado') {
        this.log.error(`Orden ${orden.orden_id} pagada sobre un cobro anulado (${orden.cobro_id})`);
        const texto = `Izipay cobró S/ ${orden.monto.toFixed(2)} de un cobro anulado (transacción ${transaccion}): aplicarlo al cobro vigente o devolverlo`;
        await registrarActividad(tx, {
          suscripcionId: cobrado.suscripcion_id,
          tipo: 'pago_sin_cobro',
          texto,
        });
        await notificar(tx, 'equipo', {
          tipo: 'pago',
          titulo: `Pago por revisar: ${cobrado.nombre_institucion}`,
          texto,
          enlace: `/equipo/suscripciones/${cobrado.suscripcion_id}`,
        });
        return { estado: 'pagado' as const, avisar: () => undefined };
      }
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
      // Si el cliente marcó «guardar esta tarjeta» en el formulario, queda para la próxima vez.
      const nueva = orden.metodo_pago_id ? null : tarjetaDe(respuesta.transactions?.[0]);
      if (nueva) await this.metodos.guardar(tx, orden.cliente_id, 'izipay', nueva);
      return { estado: 'pagado' as const, avisar: pago.avisar };
    });
    r.avisar();
    return r.estado;
  }
}

// Se reexportan para quien ya las importaba desde aquí (pruebas incluidas).
export { firmaValida, leerRespuesta };
