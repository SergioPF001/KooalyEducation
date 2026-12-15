import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { v7 as uuidv7 } from 'uuid';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  DatosInvalidos,
  DependenciaCaida,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { AjustesCobroService } from './ajustes-cobro.service';
import { TesoreriaService } from './tesoreria.service';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';

/**
 * Servidor de la API REST de Izipay (formulario incrustado, V4).
 *
 * Es el mismo para pruebas y producción: lo que decide el modo son las
 * credenciales —las de prueba empiezan por `testpassword_`—.
 * Fuente: https://github.com/izipay-pe/Server-PaymentForm-NodeJS
 */
const API_IZIPAY =
  'https://api.micuentaweb.pe/api-payment/V4/Charge/CreatePayment';

/**
 * Dominio de donde el portal de padres carga el formulario de Izipay
 * (`kr-payment-form.min.js` y su tema), con `@lyracom/embedded-form-glue`.
 */
export const ESTATICOS_IZIPAY = 'https://static.micuentaweb.pe';

/** Lo que el portal necesita para pintar el formulario de pago. */
export interface OrdenIzipay {
  ordenId: string;
  /** Ya existía una orden abierta: no debe volver a mostrarse el formulario. */
  reutilizada: boolean;
  monto: number;
  /** Los cargos que salda el pago, del más antiguo al elegido. */
  conceptos: { concepto: string; saldo: number }[];
  formToken: string;
  clavePublica: string;
  /** Dominio de los estáticos de Izipay, para cargar el formulario. */
  endpoint: string;
}

/** Lo que Izipay devuelve en `kr-answer`, en lo que importa aquí. */
interface RespuestaIzipay {
  orderStatus?: string;
  orderDetails?: {
    orderId?: string;
    orderTotalAmount?: number;
    orderCurrency?: string;
  };
  transactions?: { uuid?: string; status?: string }[];
}

/**
 * Pago de pensiones en línea con Izipay.
 *
 * El flujo, tal como lo documenta Izipay para el formulario incrustado:
 *
 *  1. El servidor pide un `formToken` a `CreatePayment` con su usuario y
 *     contraseña —nunca el navegador: la contraseña no sale de aquí—.
 *  2. El portal pinta el formulario con ese token y la clave pública.
 *  3. Izipay avisa el resultado por dos vías, ambas firmadas con
 *     HMAC-SHA-256 sobre `kr-answer`: al navegador (firma con la clave HMAC)
 *     y al servidor por la IPN (firma con la contraseña).
 *
 * El pago se registra —con su boleta— cuando llega cualquiera de las dos
 * confirmaciones válidas; la llave de idempotencia `izipay:<orden>` hace que
 * la segunda no lo duplique. La IPN es la que manda: cubre a la familia que
 * cierra la pestaña antes de volver.
 */
@Injectable()
export class IzipayService {
  private readonly log = new Logger('Izipay');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly ajustes: AjustesCobroService,
    private readonly tesoreria: TesoreriaService,
    private readonly uow: UnidadDeTrabajo,
  ) {}

  /**
   * Abre una orden para pagar un cargo.
   *
   * El importe lo calcula el servidor y no el portal: es la suma de los
   * saldos abiertos hasta el cargo elegido, porque el cobro se aplica siempre
   * del más antiguo al más nuevo. Pagar octubre con marzo vencido salda
   * primero marzo, así que la orden ya lo incluye.
   */
  async crearOrden(datos: {
    institucionId: string;
    matriculaId: string;
    cargoId: string;
    usuarioId: string;
  }): Promise<OrdenIzipay> {
    const credenciales = await this.ajustes.credencialesIzipay(
      datos.institucionId,
    );
    if (!credenciales) {
      throw new ReglaViolada('El colegio todavía no habilitó el pago en línea');
    }

    return this.uow.ejecutar(async (gestor) => {
      // Serializa los intentos de la matrícula también entre distintas réplicas.
      await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
        `izipay:matricula:${datos.matriculaId}`,
      ]);
      const previo = await this.bd.uno<Intento>(
        `SELECT id, institucion_id, matricula_id, cargo_id, orden_id,
              monto::text AS monto, estado, solicitado_por, form_token
         FROM pagos_en_linea
        WHERE matricula_id = $1 AND estado = 'pendiente'
        ORDER BY creado_en DESC LIMIT 1`,
        [datos.matriculaId],
      );
      if (previo) {
        if (previo.cargo_id !== datos.cargoId || !previo.form_token) {
          throw new ReglaViolada(
            'Hay un pago anterior sin confirmar. Consulte con tesorería antes de iniciar otro cobro.',
          );
        }
        const conceptos = await this.conceptosHasta(
          datos.matriculaId,
          datos.cargoId,
        );
        const montoActual = Number(
          conceptos.reduce((t, c) => t + c.saldo, 0).toFixed(2),
        );
        if (montoActual !== Number(previo.monto)) {
          throw new ReglaViolada(
            'El saldo cambió mientras había un pago pendiente. Consulte con tesorería antes de volver a pagar.',
          );
        }
        return {
          ordenId: previo.orden_id,
          reutilizada: true,
          monto: Number(previo.monto),
          conceptos,
          // No reenviar un formulario que quizá ya cobró y cuya IPN va retrasada.
          formToken: '',
          clavePublica: credenciales.clavePublica,
          endpoint: ESTATICOS_IZIPAY,
        };
      }

      // El mismo bloqueo de cargos que usa caja estabiliza el saldo mientras
      // se solicita el token; otro cobro no puede adelantar esta lectura.
      await gestor.query(
        `SELECT id FROM cargos WHERE matricula_id = $1 AND eliminado_en IS NULL
         AND estado IN ('pendiente','parcial','vencido')
       ORDER BY vence_en, id FOR UPDATE`,
        [datos.matriculaId],
      );
      const abiertos = await this.bd.consultar<{
        id: string;
        concepto: string;
        vence_en: string;
        saldo: string;
      }>(
        `SELECT c.id, cc.nombre AS concepto, c.vence_en::text AS vence_en,
              c.monto_neto - COALESCE((
                SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                 WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0) AS saldo
         FROM cargos c
         JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
        WHERE c.matricula_id = $1
          AND c.estado IN ('pendiente','parcial','vencido')
          AND c.eliminado_en IS NULL
        ORDER BY c.vence_en, c.id`,
        [datos.matriculaId],
      );
      const elegido = abiertos.find((c) => c.id === datos.cargoId);
      if (!elegido || Number(elegido.saldo) <= 0) {
        throw new NoEncontrado('cargo pendiente', datos.cargoId);
      }

      const incluidos = abiertos.filter(
        (c) =>
          (c.vence_en < elegido.vence_en ||
            (c.vence_en === elegido.vence_en && c.id <= elegido.id)) &&
          Number(c.saldo) > 0,
      );
      const monto = Number(
        incluidos.reduce((t, c) => t + Number(c.saldo), 0).toFixed(2),
      );

      const usuario = await this.bd.uno<{ email: string }>(
        `SELECT email::text AS email FROM usuarios WHERE id = $1`,
        [datos.usuarioId],
      );

      const ordenId = uuidv7();
      const formToken = await this.pedirFormToken(credenciales, {
        /* Izipay trabaja en céntimos. */
        amount: Math.round(monto * 100),
        currency: 'PEN',
        orderId: ordenId,
        customer: {
          email: usuario?.email,
          reference: datos.matriculaId,
        },
      });

      await this.bd.ejecutar(
        `INSERT INTO pagos_en_linea
         (id, institucion_id, matricula_id, cargo_id, orden_id, monto,
          form_token, solicitado_por, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
        [
          uuidv7(),
          datos.institucionId,
          datos.matriculaId,
          datos.cargoId,
          ordenId,
          monto.toFixed(2),
          formToken,
          datos.usuarioId,
        ],
      );

      return {
        ordenId,
        reutilizada: false,
        monto,
        conceptos: incluidos.map((c) => ({
          concepto: c.concepto,
          saldo: Number(c.saldo),
        })),
        formToken,
        clavePublica: credenciales.clavePublica,
        endpoint: ESTATICOS_IZIPAY,
      };
    });
  }

  private async conceptosHasta(matriculaId: string, cargoId: string) {
    const filas = await this.bd.consultar<{
      id: string;
      concepto: string;
      vence_en: string;
      saldo: string;
    }>(
      `SELECT c.id, cc.nombre AS concepto, c.vence_en::text AS vence_en,
              c.monto_neto - COALESCE((SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0) AS saldo
         FROM cargos c JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
        WHERE c.matricula_id = $1 AND c.eliminado_en IS NULL
          AND c.estado IN ('pendiente','parcial','vencido')
        ORDER BY c.vence_en, c.id`,
      [matriculaId],
    );
    const elegido = filas.find((c) => c.id === cargoId);
    if (!elegido) return [];
    return filas
      .filter(
        (c) =>
          (c.vence_en < elegido.vence_en ||
            (c.vence_en === elegido.vence_en && c.id <= elegido.id)) &&
          Number(c.saldo) > 0,
      )
      .map((c) => ({ concepto: c.concepto, saldo: Number(c.saldo) }));
  }

  /**
   * La IPN: Izipay avisa al servidor el resultado de una orden.
   *
   * Llega sin sesión, así que la firma es lo único que la autentica: se
   * verifica con la contraseña del colegio dueño de la orden antes de tocar
   * nada. Una firma que no cuadra se rechaza sin más.
   */
  async notificacion(cuerpo: Record<string, unknown>): Promise<void> {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    const intento = await this.intento(respuesta);
    const credenciales = await this.ajustes.credencialesIzipay(
      intento.institucion_id,
    );
    if (!credenciales) {
      throw new ReglaViolada('El pago en línea está desactivado');
    }
    if (!firmaValida(crudo, firma, credenciales.contrasena)) {
      this.log.warn(`IPN con firma inválida para la orden ${intento.orden_id}`);
      throw new DatosInvalidos('Firma de Izipay inválida');
    }
    await this.aplicar(intento, respuesta);
  }

  /**
   * El navegador vuelve del formulario con el resultado.
   *
   * Va firmado con la clave HMAC. Se procesa igual que la IPN para que la
   * familia vea su pago al instante aun si la IPN tarda —o si el colegio
   * todavía no configuró su URL en el Back Office de Izipay—.
   */
  async retorno(
    cuerpo: Record<string, unknown>,
    matriculasPermitidas: (matriculaId: string) => Promise<void>,
  ): Promise<{ estado: 'pagado' | 'rechazado' | 'pendiente' }> {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    const intento = await this.intento(respuesta);
    await matriculasPermitidas(intento.matricula_id);

    const credenciales = await this.ajustes.credencialesIzipay(
      intento.institucion_id,
    );
    if (!credenciales || !firmaValida(crudo, firma, credenciales.claveHmac)) {
      throw new DatosInvalidos('Firma de Izipay inválida');
    }
    return { estado: await this.aplicar(intento, respuesta) };
  }

  /** Consulta local para una confirmación cuya respuesta HTTP se perdió. */
  async estado(
    ordenId: string,
    matriculasPermitidas: (matriculaId: string) => Promise<void>,
  ): Promise<{ estado: 'pagado' | 'rechazado' | 'pendiente' }> {
    const intento = await this.bd.uno<Pick<Intento, 'matricula_id' | 'estado'>>(
      `SELECT matricula_id, estado FROM pagos_en_linea WHERE orden_id = $1`,
      [ordenId],
    );
    if (!intento) throw new NoEncontrado('la orden de pago', ordenId);
    await matriculasPermitidas(intento.matricula_id);
    return { estado: intento.estado };
  }

  private async aplicar(
    intento: Intento,
    respuesta: RespuestaIzipay,
  ): Promise<'pagado' | 'rechazado' | 'pendiente'> {
    return this.uow.ejecutar(async (gestor) => {
      const filas: { estado: Intento['estado']; pago_id: string | null }[] =
        await gestor.query(
          `SELECT estado, pago_id FROM pagos_en_linea WHERE id = $1 FOR UPDATE`,
          [intento.id],
        );
      if (filas[0]?.estado === 'pagado') return 'pagado';

      const transaccion = respuesta.transactions?.[0]?.uuid;
      const resumen = JSON.stringify({
        orderStatus: respuesta.orderStatus,
        orderDetails: respuesta.orderDetails,
        transactions: transaccion ? [{ uuid: transaccion }] : [],
      });

      if (respuesta.orderStatus === 'UNPAID') {
        await this.bd.ejecutar(
          `UPDATE pagos_en_linea SET estado = 'rechazado', transaccion_id = $2,
            respuesta = $3::jsonb, form_token = NULL, actualizado_en = now()
          WHERE id = $1 AND estado = 'pendiente'`,
          [intento.id, transaccion ?? null, resumen],
        );
        return 'rechazado';
      }
      if (respuesta.orderStatus !== 'PAID') return 'pendiente';

      /* Lo cobrado tiene que ser exactamente lo que se pidió. Si no cuadra no
       se registra nada y queda en el log: hay dinero de por medio y lo tiene
       que revisar una persona. */
      const centimos = Math.round(Number(intento.monto) * 100);
      if (
        respuesta.orderDetails?.orderTotalAmount !== centimos ||
        respuesta.orderDetails?.orderCurrency !== 'PEN'
      ) {
        this.log.error(
          `Orden ${intento.orden_id}: Izipay informó ${respuesta.orderDetails?.orderTotalAmount} ${respuesta.orderDetails?.orderCurrency}, se esperaba ${centimos} PEN`,
        );
        throw new ReglaViolada('El importe cobrado no coincide con la orden');
      }
      if (
        !transaccion ||
        typeof transaccion !== 'string' ||
        transaccion.length > 64
      ) {
        throw new DatosInvalidos(
          'La confirmación de pago no trae una transacción válida',
        );
      }
      const repetida = await this.bd.uno<{ orden_id: string }>(
        `SELECT orden_id FROM pagos_en_linea
        WHERE transaccion_id = $1 AND estado = 'pagado' AND id <> $2`,
        [transaccion, intento.id],
      );
      if (repetida)
        throw new ReglaViolada('La transacción ya pertenece a otra orden');

      const medio = await this.bd.uno<{ id: string }>(
        `SELECT id FROM medios_pago WHERE codigo = 'izipay' AND eliminado_en IS NULL
         AND (institucion_id = $1 OR institucion_id IS NULL)
       ORDER BY institucion_id NULLS LAST LIMIT 1`,
        [intento.institucion_id],
      );
      if (!medio) throw new NoEncontrado('el medio de pago Izipay');

      const { pago } = await this.tesoreria.registrarPago({
        matriculaId: intento.matricula_id,
        monto: Number(intento.monto),
        medioPagoId: medio.id,
        referencia: transaccion ?? intento.orden_id,
        registradoPor: intento.solicitado_por,
        idempotencyKey: `izipay:${intento.orden_id}`,
        ordenIzipay: intento.orden_id,
      });

      await this.bd.ejecutar(
        `UPDATE pagos_en_linea
          SET estado = 'pagado', pago_id = $2, transaccion_id = $3,
              respuesta = $4::jsonb, form_token = NULL, actualizado_en = now()
        WHERE id = $1 AND estado <> 'pagado'`,
        [intento.id, pago.id, transaccion, resumen],
      );
      this.log.log(`Orden ${intento.orden_id} pagada: pago ${pago.id}`);
      return 'pagado';
    });
  }

  private async intento(respuesta: RespuestaIzipay): Promise<Intento> {
    const ordenId = respuesta.orderDetails?.orderId;
    if (!ordenId) throw new DatosInvalidos('La respuesta no trae la orden');
    const intento = await this.bd.uno<Intento>(
      `SELECT id, institucion_id, matricula_id, orden_id, monto::text AS monto,
              estado, solicitado_por
         FROM pagos_en_linea WHERE orden_id = $1`,
      [ordenId],
    );
    if (!intento) throw new NoEncontrado('la orden de pago', ordenId);
    return intento;
  }

  private async pedirFormToken(
    credenciales: { usuario: string; contrasena: string },
    cuerpo: Record<string, unknown>,
  ): Promise<string> {
    let respuesta: Response;
    try {
      respuesta = await fetch(API_IZIPAY, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(
            `${credenciales.usuario}:${credenciales.contrasena}`,
          ).toString('base64')}`,
        },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (causa) {
      throw new DependenciaCaida('Izipay', causa);
    }

    const datos = (await respuesta.json().catch(() => null)) as {
      status?: string;
      answer?: {
        formToken?: string;
        errorCode?: string;
        errorMessage?: string;
      };
    } | null;

    if (
      !respuesta.ok ||
      datos?.status !== 'SUCCESS' ||
      !datos.answer?.formToken
    ) {
      this.log.error(
        `CreatePayment rechazado: ${datos?.answer?.errorCode ?? respuesta.status} ${datos?.answer?.errorMessage ?? ''}`,
      );
      throw new DependenciaCaida(
        'Izipay',
        datos?.answer?.errorMessage ?? `HTTP ${respuesta.status}`,
      );
    }
    return datos.answer.formToken;
  }
}

interface Intento {
  id: string;
  institucion_id: string;
  matricula_id: string;
  cargo_id: string | null;
  orden_id: string;
  monto: string;
  estado: 'pendiente' | 'pagado' | 'rechazado';
  solicitado_por: string;
  form_token: string | null;
}

/** `kr-answer` y `kr-hash` tal como los manda Izipay. */
function leerRespuesta(cuerpo: Record<string, unknown> | undefined): {
  respuesta: RespuestaIzipay;
  crudo: string;
  firma: string;
} {
  /* Ruta pública: sin cuerpo, Express deja `undefined` y esto era un 500 que
     cualquiera podía provocar. */
  const crudo = cuerpo?.['kr-answer'];
  const firma = cuerpo?.['kr-hash'];
  const algoritmo = cuerpo?.['kr-hash-algorithm'];
  if (typeof crudo !== 'string' || typeof firma !== 'string') {
    throw new DatosInvalidos('Faltan kr-answer o kr-hash');
  }
  if (crudo.length > 100_000 || !/^[0-9a-fA-F]{64}$/.test(firma)) {
    throw new DatosInvalidos('Respuesta o firma de Izipay inválida');
  }
  if (algoritmo !== undefined && algoritmo !== 'sha256_hmac') {
    throw new DatosInvalidos('Algoritmo de firma no admitido');
  }
  let respuesta: RespuestaIzipay;
  try {
    respuesta = JSON.parse(crudo) as RespuestaIzipay;
  } catch {
    throw new DatosInvalidos('kr-answer no es JSON');
  }
  if (
    !respuesta ||
    typeof respuesta !== 'object' ||
    typeof respuesta.orderDetails?.orderId !== 'string' ||
    respuesta.orderDetails.orderId.length > 64
  ) {
    throw new DatosInvalidos('La respuesta no trae una orden válida');
  }
  return { respuesta, crudo, firma };
}

/** HMAC-SHA-256 en hexadecimal sobre `kr-answer`, comparado en tiempo constante. */
function firmaValida(crudo: string, firma: string, clave: string): boolean {
  const esperada = Buffer.from(
    createHmac('sha256', clave).update(crudo, 'utf8').digest('hex'),
  );
  const recibida = Buffer.from(firma);
  return (
    esperada.length === recibida.length && timingSafeEqual(esperada, recibida)
  );
}
