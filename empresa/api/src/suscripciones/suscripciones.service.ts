import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { esEquipo, type Usuario } from '../auth/sesion';
import { Bd, type Consultor } from '../bd/bd.service';
import { comoSistema } from '../bd/contexto';
import { exigirAcceso, exigirUuid, NOMBRE_PLAN, registrarActividad } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { CorreoService } from '../correo/correo.service';
import { notificar } from '../notificaciones/notificaciones';
import { fechaLarga, soles } from '../correo/plantillas';
import type { Facturacion } from '../facturas/facturas';
import { rucValido } from '../solicitudes/solicitud.dto';

export type EstadoSuscripcion =
  | 'pendiente_pago'
  | 'en_implementacion'
  | 'activa'
  | 'vencida'
  | 'suspendida'
  | 'cancelada';

/** Los pasos de la puesta en marcha de los portales en el VPS del cliente. */
export const PASOS_IMPLEMENTACION = [
  { clave: 'servidor', titulo: 'Servidor (VPS) preparado' },
  { clave: 'dns', titulo: 'Dominio y DNS configurados' },
  { clave: 'despliegue', titulo: 'Portales desplegados' },
  { clave: 'datos', titulo: 'Institución y cuentas iniciales cargadas' },
  { clave: 'pruebas', titulo: 'Pruebas de acceso completadas' },
] as const;

export const PORTALES = ['alumnos', 'profesores', 'padres', 'admin'] as const;

interface FilaSuscripcion {
  id: string;
  solicitud_id: string;
  cliente_id: string;
  nombre_institucion: string;
  plan: string;
  ciclo: 'mensual' | 'anual';
  monto: number;
  estado: EstadoSuscripcion;
  implementacion: Record<string, boolean>;
  dominio: string | null;
  urls: Partial<Record<(typeof PORTALES)[number], string>>;
  facturacion: Facturacion;
  cancelar_al_vencer: boolean;
  inicio: string | null;
  vence_en: string | null;
  creado_en: Date;
}

interface FilaCobro {
  id: string;
  suscripcion_id: string;
  concepto: string;
  periodo_inicio: string | null;
  periodo_fin: string | null;
  monto: number;
  vence_en: string;
  estado: 'pendiente' | 'pagado' | 'anulado';
}

@Injectable()
export class SuscripcionesService {
  private readonly log = new Logger('Suscripciones');

  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private async resumenes(donde: string, params: unknown[]) {
    return this.bd.consultar(
      `SELECT s.id, s.nombre_institucion, s.plan, s.ciclo, s.monto, s.estado, s.inicio, s.vence_en, s.urls, s.cancelar_al_vencer,
              s.dominio, s.creado_en, c.nombre AS cliente_nombre, c.email AS cliente_email,
              p.id AS cobro_pendiente_id, p.monto AS cobro_pendiente_monto, p.vence_en AS cobro_pendiente_vence
         FROM suscripciones s
         JOIN usuarios c ON c.id = s.cliente_id
         LEFT JOIN LATERAL (
           SELECT id, monto, vence_en FROM cobros
            WHERE suscripcion_id = s.id AND estado = 'pendiente'
            ORDER BY vence_en LIMIT 1
         ) p ON true
        ${donde}
        ORDER BY s.creado_en DESC
        LIMIT 500`,
      params,
    );
  }

  delCliente(clienteId: string) {
    return this.resumenes('WHERE s.cliente_id = $1', [clienteId]);
  }

  listar(estado?: string) {
    return estado ? this.resumenes('WHERE s.estado = $1', [estado]) : this.resumenes('', []);
  }

  private async fila(id: string, bd: Consultor = this.bd, bloquear = false): Promise<FilaSuscripcion> {
    exigirUuid(id, 'la suscripción');
    const fila = await bd.uno<FilaSuscripcion>(
      `SELECT * FROM suscripciones WHERE id = $1 ${bloquear ? 'FOR UPDATE' : ''}`,
      [id],
    );
    if (!fila) throw new NotFoundException('No encontramos la suscripción');
    return fila;
  }

  async obtener(id: string, usuario: Usuario) {
    const s = await this.fila(id);
    exigirAcceso(s.cliente_id, usuario, 'la suscripción');
    const equipo = esEquipo(usuario);
    const [cliente, cobros, actividad, recordatorios] = await Promise.all([
      this.bd.uno(`SELECT id, nombre, email, telefono FROM usuarios WHERE id = $1`, [s.cliente_id]),
      this.bd.consultar(
        `SELECT id, concepto, periodo_inicio, periodo_fin, monto, vence_en, estado, pagado_en, metodo, referencia, comprobante, informado
           FROM cobros WHERE suscripcion_id = $1 ${equipo ? '' : `AND estado <> 'anulado'`}
          ORDER BY vence_en DESC, creado_en DESC`,
        [s.id],
      ),
      this.bd.consultar(
        `SELECT a.id, a.tipo, a.texto, a.visible_cliente, a.creado_en, u.nombre AS autor
           FROM actividad a LEFT JOIN usuarios u ON u.id = a.autor_id
          WHERE a.suscripcion_id = $1 ${equipo ? '' : 'AND a.visible_cliente'}
          ORDER BY a.creado_en DESC`,
        [s.id],
      ),
      equipo
        ? this.bd.consultar(
            `SELECT r.id, r.tipo, r.destinatario, r.manual, r.enviado_en, c.concepto
               FROM recordatorios_enviados r JOIN cobros c ON c.id = r.cobro_id
              WHERE c.suscripcion_id = $1 ORDER BY r.enviado_en DESC LIMIT 50`,
            [s.id],
          )
        : [],
    ]);
    return { ...s, cliente, cobros, actividad, recordatorios, pasos: PASOS_IMPLEMENTACION };
  }

  // ── Equipo: puesta en marcha ─────────────────────────────────────────

  async actualizarImplementacion(
    id: string,
    datos: { pasos?: Record<string, boolean>; dominio?: string | null; urls?: Record<string, string> },
    autor: Usuario,
  ) {
    const s = await this.fila(id);
    if (s.estado === 'cancelada') throw new ConflictException('La suscripción está cancelada');
    const pasos = { ...s.implementacion };
    const marcados: string[] = [];
    for (const paso of PASOS_IMPLEMENTACION) {
      const valor = datos.pasos?.[paso.clave];
      if (typeof valor === 'boolean' && valor !== Boolean(pasos[paso.clave])) {
        pasos[paso.clave] = valor;
        if (valor) marcados.push(paso.titulo);
      }
    }
    const urls = { ...s.urls };
    for (const portal of PORTALES) {
      const url = datos.urls?.[portal];
      if (url === undefined) continue;
      if (url && !/^https?:\/\/[^\s]+$/.test(url))
        throw new BadRequestException(`URL inválida para ${portal}`);
      if (url) urls[portal] = url;
      else delete urls[portal];
    }
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE suscripciones SET implementacion = $2, urls = $3, dominio = $4, actualizado_en = now() WHERE id = $1`,
        [s.id, pasos, urls, datos.dominio === undefined ? s.dominio : datos.dominio || null],
      );
      for (const titulo of marcados) {
        await registrarActividad(tx, {
          suscripcionId: s.id,
          autorId: autor.id,
          tipo: 'implementacion',
          texto: `Listo: ${titulo}`,
          visibleCliente: true,
        });
        await notificar(tx, s.cliente_id, {
          tipo: 'implementacion',
          titulo: `Avance en ${s.nombre_institucion}`,
          texto: `Listo: ${titulo}`,
          enlace: `/suscripciones/${s.id}`,
        });
      }
    });
    return this.obtener(id, autor);
  }

  /** Entrega los portales: desde hoy corre el primer periodo pagado. */
  async activar(id: string, autor: Usuario) {
    const s = await this.fila(id);
    if (s.estado !== 'en_implementacion') {
      throw new ConflictException('Solo se activa una suscripción pagada que está en implementación');
    }
    const faltan = PORTALES.filter((p) => !s.urls[p]);
    if (faltan.length) throw new BadRequestException(`Faltan las direcciones de: ${faltan.join(', ')}`);
    const intervalo = s.ciclo === 'anual' ? '1 year' : '1 month';
    const fechas = await this.bd.transaccion(async (tx) => {
      const f = (await tx.uno<{ inicio: string; vence_en: string }>(
        `UPDATE suscripciones SET estado = 'activa', inicio = CURRENT_DATE,
                vence_en = (CURRENT_DATE + $2::interval)::date, actualizado_en = now()
          WHERE id = $1 RETURNING inicio, vence_en`,
        [s.id, intervalo],
      ))!;
      // El primer cobro pagado queda asociado al periodo que empieza hoy.
      await tx.ejecutar(
        `UPDATE cobros SET periodo_inicio = $2, periodo_fin = $3
          WHERE suscripcion_id = $1 AND estado = 'pagado' AND periodo_inicio IS NULL`,
        [s.id, f.inicio, f.vence_en],
      );
      await registrarActividad(tx, {
        suscripcionId: s.id,
        autorId: autor.id,
        tipo: 'activada',
        texto: `Portales entregados. Periodo vigente hasta el ${fechaLarga(f.vence_en)}`,
        visibleCliente: true,
      });
      await notificar(tx, s.cliente_id, {
        tipo: 'portales',
        titulo: '¡Tus portales están en línea!',
        texto: `Ya puedes ingresar a los portales de ${s.nombre_institucion}.`,
        enlace: `/suscripciones/${s.id}`,
      });
      return f;
    });
    await this.avisarCliente(s, 'portales_activos', {
      asunto: `Los portales de ${s.nombre_institucion} están listos`,
      titulo: '¡Tus portales ya están en línea!',
      parrafos: [
        `Terminamos la configuración de Kooaly para ${s.nombre_institucion}. Estas son las direcciones de cada portal:`,
      ],
      datos: [
        ...PORTALES.map(
          (p) =>
            [`Portal ${p === 'admin' ? 'de administración' : `de ${p}`}`, s.urls[p]!] as [string, string],
        ),
        ['Próximo pago', fechaLarga(fechas.vence_en)],
      ],
      boton: { texto: 'Ver mi suscripción', url: `${this.config.URL_WEB}/suscripciones/${s.id}` },
    });
  }

  async cambiarEstado(
    id: string,
    estado: 'suspendida' | 'cancelada' | 'activa',
    motivo: string,
    autor: Usuario,
  ) {
    const s = await this.fila(id);
    const permitidos: Record<string, EstadoSuscripcion[]> = {
      suspendida: ['activa', 'vencida'],
      cancelada: ['pendiente_pago', 'en_implementacion', 'activa', 'vencida', 'suspendida'],
      activa: ['suspendida', 'vencida'],
    };
    if (!permitidos[estado].includes(s.estado)) {
      throw new ConflictException(`No se puede pasar de «${s.estado}» a «${estado}»`);
    }
    const textos = {
      suspendida: 'Servicio suspendido',
      cancelada: 'Suscripción cancelada',
      activa: 'Servicio reactivado',
    };
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(`UPDATE suscripciones SET estado = $2, actualizado_en = now() WHERE id = $1`, [
        s.id,
        estado,
      ]);
      if (estado === 'cancelada') {
        await tx.ejecutar(
          `UPDATE cobros SET estado = 'anulado' WHERE suscripcion_id = $1 AND estado = 'pendiente'`,
          [s.id],
        );
      }
      await registrarActividad(tx, {
        suscripcionId: s.id,
        autorId: autor.id,
        tipo: estado,
        texto: motivo ? `${textos[estado]}: ${motivo}` : textos[estado],
        visibleCliente: true,
      });
      await notificar(tx, s.cliente_id, {
        tipo: 'suscripcion',
        titulo: `${textos[estado]}: ${s.nombre_institucion}`,
        texto: motivo || null,
        enlace: `/suscripciones/${s.id}`,
      });
    });
  }

  // ── Cliente: facturación y cancelación ────────────────────────────────

  /** Para lo que el cliente pide sobre su suscripción y ya se comprobó: en la base solo puede leerla. */
  private comoServidor<T>(trabajo: (tx: Consultor) => Promise<T>): Promise<T> {
    return comoSistema(() => this.bd.transaccion(trabajo));
  }

  async actualizarFacturacion(id: string, usuario: Usuario, datos: Facturacion) {
    const s = await this.fila(id);
    exigirAcceso(s.cliente_id, usuario, 'la suscripción');
    const limpio: Facturacion = {};
    for (const k of ['razonSocial', 'ruc', 'direccion', 'correo'] as const) {
      const v = datos[k]?.trim();
      if (v) limpio[k] = v;
    }
    if (limpio.ruc && !rucValido(limpio.ruc))
      throw new BadRequestException('El RUC no es válido (11 dígitos)');
    // El cliente solo lee su suscripción en la base; este dato, ya validado, lo guarda el servidor.
    await this.bd.comoSistema((bd) =>
      bd.ejecutar(`UPDATE suscripciones SET facturacion = $2, actualizado_en = now() WHERE id = $1`, [
        s.id,
        limpio,
      ]),
    );
    return this.obtener(id, usuario);
  }

  /**
   * El cliente cancela. Si ya pagó el periodo en curso, el servicio sigue
   * hasta su fin y no se renueva; si no hay nada pagado por delante (por pagar,
   * vencida o suspendida), se cancela ya. Durante la implementación —ya
   * cobrada, portales a medio configurar— se conversa con soporte.
   */
  async solicitarCancelacion(id: string, usuario: Usuario, motivo: string) {
    const s = await this.fila(id);
    if (s.cliente_id !== usuario.id) throw new NotFoundException('No encontramos la suscripción');
    if (s.estado === 'cancelada') throw new ConflictException('La suscripción ya está cancelada');
    if (s.cancelar_al_vencer) throw new ConflictException('La cancelación ya está programada');
    if (s.estado === 'en_implementacion') {
      throw new ConflictException(
        'Estamos configurando tus portales: para cancelar ahora escríbenos a soporte y vemos la devolución contigo.',
      );
    }
    const inmediata = s.estado !== 'activa';
    await this.comoServidor(async (tx) => {
      if (inmediata) {
        await tx.ejecutar(
          `UPDATE suscripciones SET estado = 'cancelada', motivo_cancelacion = $2, cancelacion_solicitada_en = now(),
                  actualizado_en = now() WHERE id = $1`,
          [s.id, motivo],
        );
        await tx.ejecutar(
          `UPDATE cobros SET estado = 'anulado' WHERE suscripcion_id = $1 AND estado = 'pendiente'`,
          [s.id],
        );
      } else {
        await tx.ejecutar(
          `UPDATE suscripciones SET cancelar_al_vencer = true, motivo_cancelacion = $2, cancelacion_solicitada_en = now(),
                  actualizado_en = now() WHERE id = $1`,
          [s.id, motivo],
        );
        // La renovación ya generada para el periodo siguiente deja de cobrarse.
        await tx.ejecutar(
          `UPDATE cobros SET estado = 'anulado' WHERE suscripcion_id = $1 AND estado = 'pendiente' AND periodo_inicio >= $2`,
          [s.id, s.vence_en],
        );
      }
      await registrarActividad(tx, {
        suscripcionId: s.id,
        autorId: usuario.id,
        tipo: 'cancelacion',
        texto: inmediata
          ? `Suscripción cancelada por el cliente: ${motivo}`
          : `Cancelación programada: el servicio sigue hasta el ${fechaLarga(s.vence_en!)} y no se renovará (${motivo})`,
        visibleCliente: true,
      });
      await notificar(tx, 'equipo', {
        tipo: 'suscripcion',
        titulo: `${s.nombre_institucion} ${inmediata ? 'canceló su suscripción' : 'programó la cancelación'}`,
        texto: motivo,
        enlace: `/equipo/suscripciones/${s.id}`,
      });
    });
    void this.avisarCliente(s, 'cancelacion', {
      asunto: `Cancelación de ${s.nombre_institucion}`,
      titulo: inmediata ? 'Cancelamos tu suscripción' : 'Programamos la cancelación',
      parrafos: inmediata
        ? ['Tu suscripción quedó cancelada y no se generarán más cobros.']
        : [
            `Tus portales siguen funcionando hasta el ${fechaLarga(s.vence_en!)}. Después de esa fecha la suscripción no se renovará.`,
            'Si cambias de opinión, puedes reanudarla desde tu panel antes de esa fecha.',
          ],
      boton: { texto: 'Ver mi suscripción', url: `${this.config.URL_WEB}/suscripciones/${s.id}` },
    });
    return { inmediata, hasta: inmediata ? null : s.vence_en };
  }

  async reanudar(id: string, usuario: Usuario) {
    const s = await this.fila(id);
    if (s.cliente_id !== usuario.id) throw new NotFoundException('No encontramos la suscripción');
    if (!s.cancelar_al_vencer || s.estado !== 'activa')
      throw new ConflictException('No hay una cancelación programada');
    await this.comoServidor(async (tx) => {
      await tx.ejecutar(
        `UPDATE suscripciones SET cancelar_al_vencer = false, motivo_cancelacion = NULL, cancelacion_solicitada_en = NULL,
                actualizado_en = now() WHERE id = $1`,
        [s.id],
      );
      await registrarActividad(tx, {
        suscripcionId: s.id,
        autorId: usuario.id,
        tipo: 'reanudada',
        texto: 'El cliente reanudó la suscripción: seguirá renovándose',
        visibleCliente: true,
      });
      await notificar(tx, 'equipo', {
        tipo: 'suscripcion',
        titulo: `${s.nombre_institucion} reanudó su suscripción`,
        enlace: `/equipo/suscripciones/${s.id}`,
      });
    });
    return this.obtener(id, usuario);
  }

  // ── Cobros ───────────────────────────────────────────────────────────

  async cobro(id: string): Promise<FilaCobro & { cliente_id: string; nombre_institucion: string }> {
    exigirUuid(id, 'el cobro');
    const c = await this.bd.uno<FilaCobro & { cliente_id: string; nombre_institucion: string }>(
      `SELECT c.*, s.cliente_id, s.nombre_institucion
         FROM cobros c JOIN suscripciones s ON s.id = c.suscripcion_id WHERE c.id = $1`,
      [id],
    );
    if (!c) throw new NotFoundException('No encontramos el cobro');
    return c;
  }

  /**
   * Marca un cobro como pagado y mueve la suscripción. Lo usan Izipay, el
   * pago simulado de desarrollo y el registro manual del equipo. Es
   * idempotente: un cobro ya pagado no se vuelve a aplicar.
   */
  async registrarPago(
    tx: Consultor,
    cobroId: string,
    pago: { metodo: string; referencia?: string | null; registradoPor?: string | null },
  ): Promise<{ estado: 'aplicado' | 'ya_pagado'; avisar: () => void }> {
    const cobro = await tx.uno<FilaCobro>(`SELECT * FROM cobros WHERE id = $1 FOR UPDATE`, [cobroId]);
    if (!cobro) throw new NotFoundException('No encontramos el cobro');
    if (cobro.estado === 'pagado') return { estado: 'ya_pagado', avisar: () => undefined };
    if (cobro.estado === 'anulado') throw new ConflictException('El cobro está anulado');

    await tx.ejecutar(
      `UPDATE cobros SET estado = 'pagado', pagado_en = now(), metodo = $2, referencia = $3, registrado_por = $4,
             comprobante = nextval('comprobantes_seq')
        WHERE id = $1`,
      [cobro.id, pago.metodo, pago.referencia ?? null, pago.registradoPor ?? null],
    );
    const s = await this.fila(cobro.suscripcion_id, tx, true);
    let texto = `Pago recibido: ${soles(cobro.monto)} (${cobro.concepto})`;
    if (s.estado === 'pendiente_pago') {
      await tx.ejecutar(
        `UPDATE suscripciones SET estado = 'en_implementacion', actualizado_en = now() WHERE id = $1`,
        [s.id],
      );
      texto += '. Empezamos la configuración de tus portales';
    } else if (cobro.periodo_fin) {
      await tx.ejecutar(
        `UPDATE suscripciones
            SET vence_en = GREATEST(COALESCE(vence_en, $2::date), $2::date),
                estado = CASE WHEN estado = 'vencida' THEN 'activa' ELSE estado END,
                actualizado_en = now()
          WHERE id = $1`,
        [s.id, cobro.periodo_fin],
      );
    }
    await registrarActividad(tx, {
      suscripcionId: s.id,
      autorId: pago.registradoPor ?? null,
      tipo: 'pago',
      texto,
      visibleCliente: true,
    });
    await notificar(tx, s.cliente_id, {
      tipo: 'pago',
      titulo: `Pago recibido: ${soles(cobro.monto)}`,
      texto: cobro.concepto,
      enlace: `/suscripciones/${s.id}`,
    });
    if (s.estado === 'pendiente_pago') {
      await notificar(tx, 'equipo', {
        tipo: 'pago',
        titulo: `${s.nombre_institucion} pagó: iniciar implementación`,
        texto: `${soles(cobro.monto)} · ${cobro.concepto}`,
        enlace: `/equipo/suscripciones/${s.id}`,
      });
    }
    const primero = s.estado === 'pendiente_pago';
    this.log.log(`Cobro ${cobro.id} pagado por ${pago.metodo}`);
    // Los correos salen después del COMMIT: quien llama ejecuta `avisar()` al terminar.
    const avisar = () => {
      void this.avisarCliente(s, 'pago_recibido', {
        asunto: `Recibimos tu pago — ${s.nombre_institucion}`,
        titulo: '¡Gracias! Recibimos tu pago',
        parrafos: primero
          ? [
              'Ya empezamos a configurar tus portales. La puesta en marcha toma de 1 a 3 días hábiles y te avisaremos por correo apenas estén listos.',
            ]
          : [`Tu suscripción de ${s.nombre_institucion} queda al día.`],
        datos: [
          ['Concepto', cobro.concepto],
          ['Monto', soles(cobro.monto)],
          ['Medio', pago.metodo === 'izipay' ? 'Pago en línea (Izipay)' : pago.metodo],
          ...(cobro.periodo_fin
            ? ([['Cubre hasta', fechaLarga(cobro.periodo_fin)]] as [string, string][])
            : []),
        ],
        boton: { texto: 'Ver mi suscripción', url: `${this.config.URL_WEB}/suscripciones/${s.id}` },
      });
      if (primero) {
        void this.correo.avisarEquipo('aviso_pago', {
          asunto: `Pago recibido: ${s.nombre_institucion} — iniciar implementación`,
          titulo: 'Un cliente pagó: toca configurar sus portales',
          parrafos: [
            `${s.nombre_institucion} pagó ${soles(cobro.monto)}. Ya se puede empezar la implementación.`,
          ],
          boton: { texto: 'Abrir suscripción', url: `${this.config.URL_WEB}/equipo/suscripciones/${s.id}` },
        });
      }
    };
    return { estado: 'aplicado', avisar };
  }

  async pagoManual(cobroId: string, metodo: string, referencia: string | undefined, autor: Usuario) {
    await this.cobro(cobroId);
    const r = await this.bd.transaccion((tx) =>
      this.registrarPago(tx, cobroId, { metodo, referencia, registradoPor: autor.id }),
    );
    if (r.estado === 'ya_pagado') throw new ConflictException('Ese cobro ya estaba pagado');
    r.avisar();
  }

  async anularCobro(cobroId: string, motivo: string, autor: Usuario) {
    const c = await this.cobro(cobroId);
    if (c.estado !== 'pendiente') throw new ConflictException('Solo se anula un cobro pendiente');
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(`UPDATE cobros SET estado = 'anulado' WHERE id = $1`, [c.id]);
      await registrarActividad(tx, {
        suscripcionId: c.suscripcion_id,
        autorId: autor.id,
        tipo: 'cobro_anulado',
        texto: `Cobro anulado (${c.concepto}): ${motivo}`,
      });
    });
  }

  private async avisarCliente(
    s: { cliente_id: string },
    tipo: string,
    correo: Parameters<CorreoService['enviar']>[2],
  ) {
    const cliente = await this.bd.uno<{ email: string }>(`SELECT email FROM usuarios WHERE id = $1`, [
      s.cliente_id,
    ]);
    if (cliente) await this.correo.enviar(tipo, cliente.email, correo);
  }
}

export { NOMBRE_PLAN };
