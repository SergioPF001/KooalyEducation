import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { type Usuario } from '../auth/sesion';
import { Bd, type Consultor } from '../bd/bd.service';
import { comoSistema } from '../bd/contexto';
import { NOMBRE_PLAN, registrarActividad } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { CorreoService } from '../correo/correo.service';
import { fechaLarga, soles } from '../correo/plantillas';
import { notificar } from '../notificaciones/notificaciones';
import { SuscripcionesService } from '../suscripciones/suscripciones.service';

export interface AjustesRecordatorios {
  activo: boolean;
  /** Días antes del vencimiento en que se avisa (0 = el mismo día). */
  diasAntes: number[];
  /** Días después del vencimiento en que se insiste si sigue sin pagar. */
  diasDespues: number[];
  /** Cuántos días antes del fin del periodo se genera el cobro de renovación. */
  diasGeneracion: number;
}

const CADA_HORA = 60 * 60 * 1000;

interface CobroPendiente {
  id: string;
  concepto: string;
  monto: number;
  vence_en: string;
  dias: number;
  suscripcion_id: string;
  cliente_id: string;
  nombre_institucion: string;
  email: string;
  nombre: string;
}

/**
 * El programador de cobros y avisos. Corre una vez por hora (y al arrancar):
 *
 *  1. Genera el cobro de renovación de cada suscripción que se acerca al fin
 *     de su periodo.
 *  2. Marca como vencidas las suscripciones con un cobro impago pasado de fecha.
 *  3. Envía los recordatorios que tocan hoy según los ajustes.
 *
 * Todo es idempotente —índices únicos por periodo y por aviso— y un candado
 * consultivo evita que dos instancias lo corran a la vez.
 */
@Injectable()
export class RecordatoriosService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Recordatorios');
  private temporizadores: NodeJS.Timeout[] = [];

  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    private readonly suscripciones: SuscripcionesService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onApplicationBootstrap() {
    if (this.config.NODE_ENV === 'test') return;
    const correr = () =>
      void this.ejecutar().catch((e: unknown) => this.log.error(`Falló la ronda: ${String(e)}`));
    this.temporizadores.push(setTimeout(correr, 15_000), setInterval(correr, CADA_HORA));
  }

  onApplicationShutdown() {
    this.temporizadores.forEach((t) => clearTimeout(t));
  }

  async ajustes(): Promise<AjustesRecordatorios> {
    const fila = await this.bd.uno<{ valor: AjustesRecordatorios }>(
      `SELECT valor FROM ajustes WHERE clave = 'recordatorios'`,
    );
    return (
      fila?.valor ?? { activo: true, diasAntes: [7, 3, 1, 0], diasDespues: [1, 3, 7], diasGeneracion: 10 }
    );
  }

  async guardarAjustes(valor: AjustesRecordatorios, autor: Usuario) {
    const limpio: AjustesRecordatorios = {
      activo: valor.activo,
      diasAntes: [...new Set(valor.diasAntes)].sort((a, b) => b - a),
      diasDespues: [...new Set(valor.diasDespues)].sort((a, b) => a - b),
      diasGeneracion: valor.diasGeneracion,
    };
    if (Math.max(0, ...limpio.diasAntes) > limpio.diasGeneracion) {
      throw new ConflictException(
        'El primer aviso no puede ser antes de que exista el cobro: sube los días de generación o baja el aviso',
      );
    }
    await this.bd.ejecutar(
      `INSERT INTO ajustes (clave, valor) VALUES ('recordatorios', $1)
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now()`,
      [limpio],
    );
    this.log.log(`Ajustes de recordatorios cambiados por ${autor.email}`);
    return limpio;
  }

  historial() {
    return this.bd.consultar(
      `SELECT r.id, r.tipo, r.destinatario, r.manual, r.enviado_en, c.concepto, c.monto, c.vence_en,
              s.id AS suscripcion_id, s.nombre_institucion
         FROM recordatorios_enviados r
         JOIN cobros c ON c.id = r.cobro_id
         JOIN suscripciones s ON s.id = c.suscripcion_id
        ORDER BY r.enviado_en DESC LIMIT 200`,
    );
  }

  correos() {
    return this.bd.consultar(
      `SELECT id, destinatario, asunto, tipo, estado, error, creado_en FROM correos ORDER BY creado_en DESC LIMIT 200`,
    );
  }

  /** Una ronda completa, a nombre del sistema. Devuelve qué hizo, para mostrarlo al equipo. */
  ejecutar() {
    return comoSistema(() => this.ronda());
  }

  private async ronda(): Promise<{
    renovaciones: number;
    vencidas: number;
    avisos: number;
    cancelaciones?: number;
    omitida?: boolean;
  }> {
    const cliente = await this.bd.pool.connect();
    try {
      const { rows } = await cliente.query<{ ok: boolean }>(
        `SELECT pg_try_advisory_lock(hashtext('empresa:recordatorios')) AS ok`,
      );
      if (!rows[0]?.ok) return { renovaciones: 0, vencidas: 0, avisos: 0, omitida: true };
      try {
        const ajustes = await this.ajustes();
        const cancelaciones = await this.ejecutarCancelaciones();
        const renovaciones = await this.generarRenovaciones(ajustes);
        const vencidas = await this.marcarVencidas();
        const avisos = ajustes.activo ? await this.enviarAvisos(ajustes) : 0;
        if (renovaciones || vencidas || avisos) {
          this.log.log(`Ronda: ${renovaciones} renovaciones, ${vencidas} vencidas, ${avisos} avisos`);
        }
        return { renovaciones, vencidas, avisos, cancelaciones };
      } finally {
        await cliente.query(`SELECT pg_advisory_unlock(hashtext('empresa:recordatorios'))`);
      }
    } finally {
      cliente.release();
    }
  }

  private async generarRenovaciones(ajustes: AjustesRecordatorios): Promise<number> {
    const proximas = await this.bd.consultar<{
      id: string;
      plan: string;
      ciclo: 'mensual' | 'anual';
      monto: number;
      vence_en: string;
    }>(
      `SELECT s.id, s.plan, s.ciclo, s.monto, s.vence_en
         FROM suscripciones s
        WHERE s.estado IN ('activa', 'vencida')
          AND NOT s.cancelar_al_vencer
          AND s.vence_en IS NOT NULL
          AND s.vence_en <= CURRENT_DATE + $1::int
          AND NOT EXISTS (
            SELECT 1 FROM cobros c WHERE c.suscripcion_id = s.id AND c.estado <> 'anulado'
               AND c.periodo_inicio = s.vence_en)`,
      [ajustes.diasGeneracion],
    );
    let creadas = 0;
    for (const s of proximas) {
      const intervalo = s.ciclo === 'anual' ? '1 year' : '1 month';
      const fila = await this.bd.uno<{ periodo_fin: string }>(
        `INSERT INTO cobros (suscripcion_id, concepto, periodo_inicio, periodo_fin, monto, vence_en)
         VALUES ($1, $2, $3::date, ($3::date + $4::interval)::date, $5, $3::date)
         ON CONFLICT DO NOTHING RETURNING periodo_fin`,
        [s.id, `Renovación — Plan ${NOMBRE_PLAN[s.plan] ?? s.plan}`, s.vence_en, intervalo, s.monto],
      );
      if (!fila) continue;
      creadas++;
      await registrarActividad(this.bd, {
        suscripcionId: s.id,
        tipo: 'renovacion',
        texto: `Se generó el cobro de renovación (${soles(s.monto)}), vence el ${fechaLarga(s.vence_en)}`,
        visibleCliente: true,
      });
      await notificar(
        this.bd,
        (await this.bd.uno<{ cliente_id: string }>(`SELECT cliente_id FROM suscripciones WHERE id = $1`, [
          s.id,
        ]))!.cliente_id,
        {
          tipo: 'cobro',
          titulo: `Nuevo cobro de renovación: ${soles(s.monto)}`,
          texto: `Vence el ${fechaLarga(s.vence_en)}`,
          enlace: `/suscripciones/${s.id}`,
        },
      );
    }
    return creadas;
  }

  /** Las cancelaciones programadas por los clientes cuyo periodo pagado ya terminó. */
  private async ejecutarCancelaciones(): Promise<number> {
    const filas = await this.bd.consultar<{ id: string; cliente_id: string; nombre_institucion: string }>(
      `UPDATE suscripciones SET estado = 'cancelada', actualizado_en = now()
        WHERE cancelar_al_vencer AND estado IN ('activa', 'vencida') AND vence_en <= CURRENT_DATE
        RETURNING id, cliente_id, nombre_institucion`,
    );
    for (const f of filas) {
      await this.bd.ejecutar(
        `UPDATE cobros SET estado = 'anulado' WHERE suscripcion_id = $1 AND estado = 'pendiente'`,
        [f.id],
      );
      await registrarActividad(this.bd, {
        suscripcionId: f.id,
        tipo: 'cancelada',
        texto: 'Terminó el periodo pagado: la suscripción quedó cancelada, como pidió el cliente',
        visibleCliente: true,
      });
      await notificar(this.bd, f.cliente_id, {
        tipo: 'suscripcion',
        titulo: `Tu suscripción de ${f.nombre_institucion} terminó`,
        enlace: `/suscripciones/${f.id}`,
      });
      await notificar(this.bd, 'equipo', {
        tipo: 'suscripcion',
        titulo: `${f.nombre_institucion}: cancelación ejecutada`,
        texto: 'Dar de baja sus portales',
        enlace: `/equipo/suscripciones/${f.id}`,
      });
    }
    return filas.length;
  }

  private async marcarVencidas(): Promise<number> {
    const filas = await this.bd.consultar<{ id: string }>(
      `UPDATE suscripciones s SET estado = 'vencida', actualizado_en = now()
        WHERE s.estado = 'activa'
          AND EXISTS (SELECT 1 FROM cobros c WHERE c.suscripcion_id = s.id
                       AND c.estado = 'pendiente' AND c.vence_en < CURRENT_DATE)
        RETURNING s.id`,
    );
    for (const f of filas) {
      await registrarActividad(this.bd, {
        suscripcionId: f.id,
        tipo: 'vencida',
        texto: 'El pago de la renovación venció sin registrarse',
        visibleCliente: true,
      });
      await notificar(
        this.bd,
        (await this.bd.uno<{ cliente_id: string }>(`SELECT cliente_id FROM suscripciones WHERE id = $1`, [
          f.id,
        ]))!.cliente_id,
        {
          tipo: 'cobro',
          titulo: 'Tienes un pago vencido',
          texto: 'Ponte al día para evitar la suspensión del servicio.',
          enlace: `/suscripciones/${f.id}`,
        },
      );
    }
    return filas.length;
  }

  private pendientes(bd: Consultor, donde = '', params: unknown[] = []) {
    return bd.consultar<CobroPendiente>(
      `SELECT c.id, c.concepto, c.monto, c.vence_en, (c.vence_en - CURRENT_DATE) AS dias,
              s.id AS suscripcion_id, s.cliente_id, s.nombre_institucion, u.email, u.nombre
         FROM cobros c
         JOIN suscripciones s ON s.id = c.suscripcion_id
         JOIN usuarios u ON u.id = s.cliente_id
        WHERE c.estado = 'pendiente' AND s.estado NOT IN ('cancelada', 'suspendida') AND u.activo ${donde}`,
      params,
    );
  }

  private async enviarAvisos(ajustes: AjustesRecordatorios): Promise<number> {
    let enviados = 0;
    for (const c of await this.pendientes(this.bd)) {
      const tipo =
        c.dias >= 0
          ? ajustes.diasAntes.includes(c.dias)
            ? `antes_${c.dias}`
            : null
          : ajustes.diasDespues.includes(-c.dias)
            ? `despues_${-c.dias}`
            : null;
      if (!tipo) continue;
      // El índice único reserva el aviso: si ya salió hoy (u otra instancia lo tomó), no se repite.
      const reservado = await this.bd.uno(
        `INSERT INTO recordatorios_enviados (cobro_id, tipo, destinatario) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING id`,
        [c.id, tipo, c.email],
      );
      if (!reservado) continue;
      await this.correo.enviar(`recordatorio_${tipo}`, c.email, this.redactar(c));
      await notificar(this.bd, c.cliente_id, {
        tipo: 'cobro',
        titulo: this.redactar(c).titulo,
        texto: `${c.concepto} · ${soles(c.monto)}`,
        enlace: `/suscripciones/${c.suscripcion_id}`,
      });
      enviados++;
    }
    return enviados;
  }

  /** Aviso manual desde el panel del equipo, fuera del calendario. */
  async recordarAhora(cobroId: string, autor: Usuario) {
    const cobro = await this.suscripciones.cobro(cobroId);
    if (cobro.estado !== 'pendiente') throw new ConflictException('Ese cobro no está pendiente');
    const [c] = await this.pendientes(this.bd, 'AND c.id = $1', [cobroId]);
    if (!c) throw new ConflictException('La suscripción no admite avisos (cancelada o suspendida)');
    await this.bd.ejecutar(
      `INSERT INTO recordatorios_enviados (cobro_id, tipo, destinatario, manual) VALUES ($1, 'manual', $2, true)`,
      [c.id, c.email],
    );
    const ok = await this.correo.enviar('recordatorio_manual', c.email, this.redactar(c));
    await notificar(this.bd, c.cliente_id, {
      tipo: 'cobro',
      titulo: this.redactar(c).titulo,
      texto: `${c.concepto} · ${soles(c.monto)}`,
      enlace: `/suscripciones/${c.suscripcion_id}`,
    });
    await registrarActividad(this.bd, {
      suscripcionId: c.suscripcion_id,
      autorId: autor.id,
      tipo: 'recordatorio',
      texto: `Recordatorio de pago enviado a ${c.email}${ok ? '' : ' (falló el envío)'}`,
    });
    return { enviado: ok };
  }

  private redactar(c: CobroPendiente) {
    const nombre = c.nombre.split(' ')[0];
    const titulo =
      c.dias > 1
        ? `Tu pago vence en ${c.dias} días`
        : c.dias === 1
          ? 'Tu pago vence mañana'
          : c.dias === 0
            ? 'Tu pago vence hoy'
            : `Tu pago está vencido hace ${-c.dias} ${c.dias === -1 ? 'día' : 'días'}`;
    return {
      asunto: `${titulo} — ${c.nombre_institucion}`,
      titulo,
      parrafos: [
        c.dias >= 0
          ? `Hola, ${nombre}. Te recordamos que se acerca la fecha de pago de la suscripción de ${c.nombre_institucion}.`
          : `Hola, ${nombre}. Aún no registramos el pago de la suscripción de ${c.nombre_institucion}. Para evitar la suspensión del servicio, págalo lo antes posible.`,
        'Puedes pagar con tarjeta desde tu panel en pocos minutos. Si ya pagaste por otro medio, responde a este correo con el comprobante.',
      ],
      datos: [
        ['Concepto', c.concepto],
        ['Monto', soles(c.monto)],
        ['Vence', fechaLarga(c.vence_en)],
      ] as [string, string][],
      boton: { texto: 'Pagar ahora', url: `${this.config.URL_WEB}/suscripciones/${c.suscripcion_id}` },
    };
  }
}
