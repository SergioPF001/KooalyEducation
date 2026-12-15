import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { esEquipo, type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { exigirAcceso, exigirUuid, NOMBRE_PLAN, registrarActividad } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { CorreoService } from '../correo/correo.service';
import { fechaLarga, soles } from '../correo/plantillas';
import { notificar } from '../notificaciones/notificaciones';
import type { AprobarDto, DatosSolicitudDto } from './solicitud.dto';

export type EstadoSolicitud = 'borrador' | 'en_revision' | 'observada' | 'aprobada' | 'rechazada';

interface FilaSolicitud {
  id: string;
  cliente_id: string;
  estado: EstadoSolicitud;
  datos: Record<string, unknown>;
  nombre_institucion: string | null;
  tipo_institucion: string | null;
  plan_solicitado: string | null;
  asesor_id: string | null;
  mensaje_revision: string | null;
  enviada_en: Date | null;
  revisada_en: Date | null;
  creado_en: Date;
  actualizado_en: Date;
}

/** Días que tiene el cliente para hacer el primer pago tras la aprobación. */
const DIAS_PRIMER_PAGO = 7;

const COLUMNAS = `s.id, s.cliente_id, s.estado, s.datos, s.nombre_institucion, s.tipo_institucion,
  s.plan_solicitado, s.asesor_id, s.mensaje_revision, s.enviada_en, s.revisada_en, s.creado_en, s.actualizado_en`;

@Injectable()
export class SolicitudesService {
  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /** Lo que se muestra en listas: sin el formulario completo. */
  private async resumenes(donde: string, params: unknown[]) {
    return this.bd.consultar(
      `SELECT s.id, s.estado, s.nombre_institucion, s.tipo_institucion, s.plan_solicitado,
              s.enviada_en, s.revisada_en, s.creado_en, s.actualizado_en,
              c.id AS cliente_id, c.nombre AS cliente_nombre, c.email AS cliente_email,
              a.nombre AS asesor_nombre, su.id AS suscripcion_id, su.estado AS suscripcion_estado
         FROM solicitudes s
         JOIN usuarios c ON c.id = s.cliente_id
         LEFT JOIN usuarios a ON a.id = s.asesor_id
         LEFT JOIN suscripciones su ON su.solicitud_id = s.id
        ${donde}
        ORDER BY COALESCE(s.enviada_en, s.actualizado_en) DESC
        LIMIT 500`,
      params,
    );
  }

  delCliente(clienteId: string) {
    return this.resumenes('WHERE s.cliente_id = $1', [clienteId]);
  }

  listar(estado?: string) {
    return estado
      ? this.resumenes('WHERE s.estado = $1', [estado])
      : this.resumenes(`WHERE s.estado <> 'borrador'`, []);
  }

  /** Un borrador vacío ya abierto se reutiliza: evita solicitudes fantasma. */
  async crear(cliente: Usuario) {
    const abierto = await this.bd.uno<{ id: string }>(
      `SELECT id FROM solicitudes WHERE cliente_id = $1 AND estado = 'borrador' AND nombre_institucion IS NULL
        ORDER BY creado_en DESC LIMIT 1`,
      [cliente.id],
    );
    if (abierto) return abierto;
    const datos = {
      contacto: { correo: cliente.email, telefono: cliente.telefono ?? '', canal: 'whatsapp' },
    };
    return (await this.bd.uno<{ id: string }>(
      `INSERT INTO solicitudes (cliente_id, datos) VALUES ($1, $2) RETURNING id`,
      [cliente.id, datos],
    ))!;
  }

  private async fila(id: string): Promise<FilaSolicitud> {
    exigirUuid(id, 'la solicitud');
    const fila = await this.bd.uno<FilaSolicitud>(`SELECT ${COLUMNAS} FROM solicitudes s WHERE s.id = $1`, [
      id,
    ]);
    if (!fila) throw new NotFoundException('No encontramos la solicitud');
    return fila;
  }

  async obtener(id: string, usuario: Usuario) {
    const s = await this.fila(id);
    exigirAcceso(s.cliente_id, usuario, 'la solicitud');
    const equipo = esEquipo(usuario);
    const [cliente, asesor, suscripcion, actividad] = await Promise.all([
      this.bd.uno(`SELECT id, nombre, email, telefono, creado_en FROM usuarios WHERE id = $1`, [
        s.cliente_id,
      ]),
      s.asesor_id
        ? this.bd.uno(`SELECT id, nombre, email, telefono FROM usuarios WHERE id = $1`, [s.asesor_id])
        : null,
      this.bd.uno(`SELECT id, estado FROM suscripciones WHERE solicitud_id = $1`, [s.id]),
      this.bd.consultar(
        `SELECT a.id, a.tipo, a.texto, a.visible_cliente, a.creado_en, u.nombre AS autor
           FROM actividad a LEFT JOIN usuarios u ON u.id = a.autor_id
          WHERE a.solicitud_id = $1 ${equipo ? '' : 'AND a.visible_cliente'}
          ORDER BY a.creado_en DESC`,
        [s.id],
      ),
    ]);
    return { ...s, cliente, asesor, suscripcion, actividad };
  }

  private exigirEditable(s: FilaSolicitud, usuario: Usuario) {
    if (s.cliente_id !== usuario.id) throw new NotFoundException('No encontramos la solicitud');
    if (s.estado !== 'borrador' && s.estado !== 'observada') {
      throw new ConflictException('La solicitud ya está en revisión y no se puede editar');
    }
  }

  /** Guarda lo escrito hasta ahora, aunque esté incompleto. */
  async guardarBorrador(id: string, usuario: Usuario, datos: Record<string, unknown>) {
    const s = await this.fila(id);
    this.exigirEditable(s, usuario);
    if (JSON.stringify(datos).length > 30_000)
      throw new BadRequestException('El formulario es demasiado largo');
    const institucion = datos.institucion as { nombre?: unknown } | undefined;
    const texto = (v: unknown, max: number) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
    await this.bd.ejecutar(
      `UPDATE solicitudes SET datos = $2, nombre_institucion = $3, tipo_institucion = $4,
              plan_solicitado = $5, actualizado_en = now()
        WHERE id = $1`,
      [id, datos, texto(institucion?.nombre, 160), texto(datos.tipoInstitucion, 20), texto(datos.plan, 20)],
    );
    return { guardado: true };
  }

  async enviar(id: string, usuario: Usuario, datos: DatosSolicitudDto) {
    const s = await this.fila(id);
    this.exigirEditable(s, usuario);
    const reenvio = s.estado === 'observada';
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE solicitudes SET datos = $2, nombre_institucion = $3, tipo_institucion = $4, plan_solicitado = $5,
                estado = 'en_revision', enviada_en = now(), actualizado_en = now()
          WHERE id = $1`,
        [id, datos, datos.institucion.nombre, datos.tipoInstitucion, datos.plan],
      );
      await registrarActividad(tx, {
        solicitudId: id,
        autorId: usuario.id,
        tipo: 'enviada',
        texto: reenvio ? 'El cliente corrigió y reenvió la solicitud' : 'Solicitud enviada a revisión',
        visibleCliente: true,
      });
      await notificar(tx, 'equipo', {
        tipo: 'solicitud',
        titulo: `${reenvio ? 'Solicitud corregida' : 'Nueva solicitud'}: ${datos.institucion.nombre}`,
        texto: `${usuario.nombre} la envió a revisión`,
        enlace: `/equipo/solicitudes/${id}`,
      });
    });
    void this.correo.enviar('solicitud_recibida', usuario.email, {
      asunto: `Recibimos la solicitud de ${datos.institucion.nombre}`,
      titulo: 'Tu solicitud está en revisión',
      parrafos: [
        `Gracias, ${usuario.nombre.split(' ')[0]}. Recibimos la solicitud de ${datos.institucion.nombre}.`,
        `Un asesor la revisará y se pondrá en contacto contigo por ${datos.contacto.canal === 'correo' ? 'correo electrónico' : datos.contacto.canal === 'llamada' ? 'teléfono' : 'WhatsApp'} para resolver tus dudas y acordar los términos del servicio.`,
      ],
      boton: { texto: 'Ver mi solicitud', url: `${this.config.URL_WEB}/solicitudes/${id}` },
    });
    void this.correo.avisarEquipo('aviso_solicitud', {
      asunto: `${reenvio ? 'Solicitud corregida' : 'Nueva solicitud'}: ${datos.institucion.nombre}`,
      titulo: reenvio ? 'Un cliente corrigió su solicitud' : 'Llegó una solicitud nueva',
      parrafos: [`${usuario.nombre} (${usuario.email}) envió la solicitud de ${datos.institucion.nombre}.`],
      datos: [
        ['Tipo', datos.tipoInstitucion],
        ['Plan de interés', NOMBRE_PLAN[datos.plan] ?? datos.plan],
        ['Estudiantes', String(datos.institucion.estudiantes)],
      ],
      boton: { texto: 'Revisar solicitud', url: `${this.config.URL_WEB}/equipo/solicitudes/${id}` },
    });
    return { estado: 'en_revision' };
  }

  /** El cliente descarta un borrador que no envió. */
  async eliminarBorrador(id: string, usuario: Usuario) {
    const s = await this.fila(id);
    if (s.cliente_id !== usuario.id || s.estado !== 'borrador') {
      throw new ConflictException('Solo se puede eliminar un borrador sin enviar');
    }
    await this.bd.ejecutar(`DELETE FROM solicitudes WHERE id = $1`, [id]);
  }

  // ── Equipo ──────────────────────────────────────────────────────────

  private enRevision(s: FilaSolicitud) {
    if (s.estado !== 'en_revision' && s.estado !== 'observada') {
      throw new ConflictException('La solicitud ya no está en revisión');
    }
  }

  async asignar(id: string, asesorId: string | null, autor: Usuario) {
    const s = await this.fila(id);
    let nombre = 'nadie';
    if (asesorId) {
      const asesor = await this.bd.uno<{ nombre: string }>(
        `SELECT nombre FROM usuarios WHERE id = $1 AND rol IN ('asesor', 'admin') AND activo`,
        [asesorId],
      );
      if (!asesor) throw new BadRequestException('Ese asesor no existe o está inactivo');
      nombre = asesor.nombre;
    }
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(`UPDATE solicitudes SET asesor_id = $2, actualizado_en = now() WHERE id = $1`, [
        s.id,
        asesorId,
      ]);
      await registrarActividad(tx, {
        solicitudId: s.id,
        autorId: autor.id,
        tipo: 'asignada',
        texto: asesorId ? `Asignada a ${nombre}` : 'Se quitó el asesor asignado',
      });
    });
  }

  async nota(id: string, texto: string, autor: Usuario) {
    const s = await this.fila(id);
    await registrarActividad(this.bd, { solicitudId: s.id, autorId: autor.id, tipo: 'nota', texto });
  }

  /** Devuelve la solicitud al cliente para que corrija algo. */
  async observar(id: string, mensaje: string, autor: Usuario) {
    const s = await this.fila(id);
    this.enRevision(s);
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE solicitudes SET estado = 'observada', mensaje_revision = $2, revisada_en = now(),
                asesor_id = COALESCE(asesor_id, $3), actualizado_en = now()
          WHERE id = $1`,
        [s.id, mensaje, autor.id],
      );
      await registrarActividad(tx, {
        solicitudId: s.id,
        autorId: autor.id,
        tipo: 'observada',
        texto: `Necesitamos que revises algunos datos: ${mensaje}`,
        visibleCliente: true,
      });
      await notificar(tx, s.cliente_id, {
        tipo: 'solicitud',
        titulo: 'Revisa tu solicitud',
        texto: mensaje,
        enlace: `/solicitudes/${s.id}`,
      });
    });
    await this.avisarCliente(s, 'solicitud_observada', {
      asunto: `Revisa la solicitud de ${s.nombre_institucion}`,
      titulo: 'Necesitamos un dato más',
      parrafos: ['Revisamos tu solicitud y hay algo por corregir o completar:', mensaje],
      boton: { texto: 'Corregir la solicitud', url: `${this.config.URL_WEB}/solicitudes/${s.id}` },
    });
  }

  async rechazar(id: string, motivo: string, autor: Usuario) {
    const s = await this.fila(id);
    this.enRevision(s);
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE solicitudes SET estado = 'rechazada', mensaje_revision = $2, revisada_en = now(), actualizado_en = now()
          WHERE id = $1`,
        [s.id, motivo],
      );
      await registrarActividad(tx, {
        solicitudId: s.id,
        autorId: autor.id,
        tipo: 'rechazada',
        texto: `Solicitud no aprobada: ${motivo}`,
        visibleCliente: true,
      });
      await notificar(tx, s.cliente_id, {
        tipo: 'solicitud',
        titulo: 'No pudimos aprobar tu solicitud',
        texto: motivo,
        enlace: `/solicitudes/${s.id}`,
      });
    });
    await this.avisarCliente(s, 'solicitud_rechazada', {
      asunto: `Sobre la solicitud de ${s.nombre_institucion}`,
      titulo: 'No pudimos aprobar tu solicitud',
      parrafos: [
        motivo,
        'Si quieres conversarlo, responde a este correo o escríbenos desde la sección de soporte.',
      ],
    });
  }

  /**
   * Aprueba con las condiciones acordadas con el cliente: crea la suscripción
   * y su primer cobro, que el cliente ya puede pagar desde su panel.
   */
  async aprobar(id: string, dto: AprobarDto, autor: Usuario) {
    const s = await this.fila(id);
    this.enRevision(s);
    const nombre = s.nombre_institucion ?? 'Institución';
    const plan = NOMBRE_PLAN[dto.plan] ?? dto.plan;
    const suscripcion = await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE solicitudes SET estado = 'aprobada', mensaje_revision = $2, revisada_en = now(),
                asesor_id = COALESCE(asesor_id, $3), actualizado_en = now()
          WHERE id = $1`,
        [s.id, dto.mensaje ?? null, autor.id],
      );
      const dominio = (s.datos.dominio as { tiene?: boolean; nombre?: string } | undefined) ?? {};
      const sus = (await tx.uno<{ id: string }>(
        `INSERT INTO suscripciones (solicitud_id, cliente_id, nombre_institucion, plan, ciclo, monto, dominio)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [s.id, s.cliente_id, nombre, dto.plan, dto.ciclo, dto.monto, dominio.tiene ? dominio.nombre : null],
      ))!;
      const cobro = (await tx.uno<{ vence_en: string }>(
        `INSERT INTO cobros (suscripcion_id, concepto, monto, vence_en)
         VALUES ($1, $2, $3, CURRENT_DATE + $4::int) RETURNING vence_en`,
        [
          sus.id,
          `Primer pago — Plan ${plan} (${dto.ciclo === 'anual' ? '1 año' : '1 mes'})`,
          dto.monto,
          DIAS_PRIMER_PAGO,
        ],
      ))!;
      await registrarActividad(tx, {
        solicitudId: s.id,
        autorId: autor.id,
        tipo: 'aprobada',
        texto: `Solicitud aprobada: Plan ${plan}, ${soles(dto.monto)} ${dto.ciclo === 'anual' ? 'al año' : 'al mes'}`,
        visibleCliente: true,
      });
      await registrarActividad(tx, {
        solicitudId: s.id,
        suscripcionId: sus.id,
        autorId: autor.id,
        tipo: 'creada',
        texto: `Suscripción creada; primer pago hasta el ${fechaLarga(cobro.vence_en)}`,
        visibleCliente: true,
      });
      await notificar(tx, s.cliente_id, {
        tipo: 'solicitud',
        titulo: `¡Aprobamos la solicitud de ${nombre}!`,
        texto: 'Ya puedes pagar tu suscripción para empezar la configuración.',
        enlace: `/suscripciones/${sus.id}`,
      });
      return { ...sus, venceEn: cobro.vence_en };
    });
    await this.avisarCliente(s, 'solicitud_aprobada', {
      asunto: `¡Aprobamos la solicitud de ${nombre}!`,
      titulo: 'Tu solicitud fue aprobada',
      parrafos: [
        ...(dto.mensaje ? [dto.mensaje] : []),
        'Ya puedes pagar tu suscripción desde tu panel. Apenas se confirme el pago empezamos a configurar tus portales; la puesta en marcha toma de 1 a 3 días hábiles.',
      ],
      datos: [
        ['Plan', plan],
        ['Monto', `${soles(dto.monto)} ${dto.ciclo === 'anual' ? 'al año' : 'al mes'}`],
        ['Pagar hasta', fechaLarga(suscripcion.venceEn)],
      ],
      boton: { texto: 'Pagar mi suscripción', url: `${this.config.URL_WEB}/suscripciones/${suscripcion.id}` },
    });
    return { suscripcionId: suscripcion.id };
  }

  private async avisarCliente(
    s: FilaSolicitud,
    tipo: string,
    correo: Parameters<CorreoService['enviar']>[2],
  ) {
    const cliente = await this.bd.uno<{ email: string }>(`SELECT email FROM usuarios WHERE id = $1`, [
      s.cliente_id,
    ]);
    if (cliente) void this.correo.enviar(tipo, cliente.email, correo);
  }
}
