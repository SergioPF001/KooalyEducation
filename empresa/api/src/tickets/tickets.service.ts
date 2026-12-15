import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { esEquipo, type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { exigirAcceso, exigirUuid } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { notificar } from '../notificaciones/notificaciones';
import { CorreoService } from '../correo/correo.service';

export const CATEGORIAS = ['tecnico', 'facturacion', 'implementacion', 'cuenta', 'otro'] as const;
export const PRIORIDADES = ['baja', 'media', 'alta'] as const;
export const ESTADOS_TICKET = ['abierto', 'en_progreso', 'esperando_cliente', 'resuelto', 'cerrado'] as const;

interface FilaTicket {
  id: string;
  numero: number;
  cliente_id: string;
  suscripcion_id: string | null;
  asunto: string;
  categoria: string;
  prioridad: string;
  estado: (typeof ESTADOS_TICKET)[number];
  asignado_a: string | null;
}

@Injectable()
export class TicketsService {
  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  listar(usuario: Usuario, filtro: { estado?: string; abiertos?: boolean }) {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (!esEquipo(usuario)) {
      params.push(usuario.id);
      condiciones.push(`t.cliente_id = $${params.length}`);
    }
    if (filtro.estado) {
      params.push(filtro.estado);
      condiciones.push(`t.estado = $${params.length}`);
    } else if (filtro.abiertos) {
      condiciones.push(`t.estado NOT IN ('resuelto', 'cerrado')`);
    }
    return this.bd.consultar(
      `SELECT t.id, t.numero, t.asunto, t.categoria, t.prioridad, t.estado, t.creado_en, t.actualizado_en,
              c.nombre AS cliente_nombre, c.email AS cliente_email, a.nombre AS asignado_nombre,
              s.nombre_institucion,
              (SELECT u.rol <> 'cliente' FROM mensajes_ticket m JOIN usuarios u ON u.id = m.autor_id
                WHERE m.ticket_id = t.id ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_es_equipo
         FROM tickets t
         JOIN usuarios c ON c.id = t.cliente_id
         LEFT JOIN usuarios a ON a.id = t.asignado_a
         LEFT JOIN suscripciones s ON s.id = t.suscripcion_id
        ${condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''}
        ORDER BY t.actualizado_en DESC LIMIT 500`,
      params,
    );
  }

  private async fila(id: string): Promise<FilaTicket> {
    exigirUuid(id, 'el ticket');
    const t = await this.bd.uno<FilaTicket>(`SELECT * FROM tickets WHERE id = $1`, [id]);
    if (!t) throw new NotFoundException('No encontramos el ticket');
    return t;
  }

  async obtener(id: string, usuario: Usuario) {
    const t = await this.fila(id);
    exigirAcceso(t.cliente_id, usuario, 'el ticket');
    const [cliente, mensajes, suscripcion] = await Promise.all([
      this.bd.uno(`SELECT id, nombre, email, telefono FROM usuarios WHERE id = $1`, [t.cliente_id]),
      this.bd.consultar(
        `SELECT m.id, m.texto, m.creado_en, u.nombre AS autor, u.rol <> 'cliente' AS es_equipo
           FROM mensajes_ticket m JOIN usuarios u ON u.id = m.autor_id
          WHERE m.ticket_id = $1 ORDER BY m.creado_en`,
        [t.id],
      ),
      t.suscripcion_id
        ? this.bd.uno(`SELECT id, nombre_institucion, estado FROM suscripciones WHERE id = $1`, [
            t.suscripcion_id,
          ])
        : null,
    ]);
    return { ...t, cliente, mensajes, suscripcion };
  }

  async crear(
    usuario: Usuario,
    datos: { asunto: string; categoria: string; prioridad?: string; mensaje: string; suscripcionId?: string },
  ) {
    if (datos.suscripcionId) {
      const propia = await this.bd.uno(`SELECT 1 FROM suscripciones WHERE id = $1 AND cliente_id = $2`, [
        datos.suscripcionId,
        usuario.id,
      ]);
      if (!propia) throw new BadRequestException('Esa suscripción no es tuya');
    }
    const ticket = await this.bd.transaccion(async (tx) => {
      const t = (await tx.uno<{ id: string; numero: number }>(
        `INSERT INTO tickets (cliente_id, suscripcion_id, asunto, categoria, prioridad)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, numero`,
        [usuario.id, datos.suscripcionId ?? null, datos.asunto, datos.categoria, datos.prioridad ?? 'media'],
      ))!;
      await tx.ejecutar(`INSERT INTO mensajes_ticket (ticket_id, autor_id, texto) VALUES ($1, $2, $3)`, [
        t.id,
        usuario.id,
        datos.mensaje,
      ]);
      await notificar(tx, 'equipo', {
        tipo: 'ticket',
        titulo: `Ticket #${t.numero}: ${datos.asunto}`,
        texto: `${usuario.nombre} abrió un ticket`,
        enlace: `/soporte/${t.id}`,
      });
      return t;
    });
    void this.correo.avisarEquipo('aviso_ticket', {
      asunto: `Ticket #${ticket.numero}: ${datos.asunto}`,
      titulo: 'Llegó un ticket de soporte',
      parrafos: [`${usuario.nombre} (${usuario.email}) escribió:`, datos.mensaje],
      boton: { texto: 'Responder', url: `${this.config.URL_WEB}/soporte/${ticket.id}` },
    });
    return ticket;
  }

  async responder(id: string, usuario: Usuario, texto: string) {
    const t = await this.fila(id);
    exigirAcceso(t.cliente_id, usuario, 'el ticket');
    if (t.estado === 'cerrado')
      throw new ConflictException('El ticket está cerrado; abre uno nuevo si necesitas algo más');
    const equipo = esEquipo(usuario);
    /* Responder mueve el ticket: si escribe el equipo queda esperando al
       cliente; si escribe el cliente vuelve a la bandeja del equipo. */
    const estado = equipo ? 'esperando_cliente' : t.estado === 'en_progreso' ? 'en_progreso' : 'abierto';
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(`INSERT INTO mensajes_ticket (ticket_id, autor_id, texto) VALUES ($1, $2, $3)`, [
        t.id,
        usuario.id,
        texto,
      ]);
      await tx.ejecutar(
        `UPDATE tickets SET estado = $2, asignado_a = COALESCE(asignado_a, $3), actualizado_en = now() WHERE id = $1`,
        [t.id, estado, equipo ? usuario.id : null],
      );
      if (equipo) {
        await notificar(tx, t.cliente_id, {
          tipo: 'ticket',
          titulo: `Respondimos tu ticket #${t.numero}`,
          texto: texto.slice(0, 160),
          enlace: `/soporte/${t.id}`,
        });
      } else {
        await notificar(tx, t.asignado_a ?? 'equipo', {
          tipo: 'ticket',
          titulo: `Nueva respuesta en el ticket #${t.numero}`,
          texto: `${usuario.nombre}: ${texto.slice(0, 140)}`,
          enlace: `/soporte/${t.id}`,
        });
      }
    });
    if (equipo) {
      const cliente = await this.bd.uno<{ email: string }>(`SELECT email FROM usuarios WHERE id = $1`, [
        t.cliente_id,
      ]);
      if (cliente) {
        void this.correo.enviar('ticket_respondido', cliente.email, {
          asunto: `Respuesta a tu ticket #${t.numero}: ${t.asunto}`,
          titulo: 'Te respondimos',
          parrafos: [`${usuario.nombre}, del equipo de Kooaly, escribió:`, texto],
          boton: { texto: 'Ver la conversación', url: `${this.config.URL_WEB}/soporte/${t.id}` },
        });
      }
    }
  }

  async actualizar(
    id: string,
    usuario: Usuario,
    cambios: { estado?: string; prioridad?: string; asignadoA?: string | null },
  ) {
    const t = await this.fila(id);
    exigirAcceso(t.cliente_id, usuario, 'el ticket');
    if (!esEquipo(usuario)) {
      // El cliente solo puede dar por resuelto su propio ticket.
      if (cambios.estado !== 'cerrado' || cambios.prioridad || cambios.asignadoA !== undefined) {
        throw new BadRequestException('Solo puedes cerrar tu ticket');
      }
    }
    if (cambios.asignadoA) {
      const ok = await this.bd.uno(
        `SELECT 1 FROM usuarios WHERE id = $1 AND rol IN ('asesor', 'admin') AND activo`,
        [cambios.asignadoA],
      );
      if (!ok) throw new BadRequestException('Ese miembro del equipo no existe o está inactivo');
    }
    await this.bd.ejecutar(
      `UPDATE tickets SET estado = COALESCE($2, estado), prioridad = COALESCE($3, prioridad),
              asignado_a = CASE WHEN $4 THEN $5::uuid ELSE asignado_a END, actualizado_en = now()
        WHERE id = $1`,
      [
        t.id,
        cambios.estado ?? null,
        cambios.prioridad ?? null,
        cambios.asignadoA !== undefined,
        cambios.asignadoA ?? null,
      ],
    );
    return this.obtener(id, usuario);
  }
}
