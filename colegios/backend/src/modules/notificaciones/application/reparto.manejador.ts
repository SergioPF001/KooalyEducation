import { Inject, Injectable, Logger } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';
import { CacheService } from '../../../shared/cache/cache.service';
import {
  SALA,
  TiempoRealService,
} from '../../../shared/tiempo-real/tiempo-real.service';
import type { TipoNotificacion } from '../infrastructure/entities/notificacion.entity';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/** Un aviso ya resuelto: a quién, qué dice y adónde lleva. */
interface AvisoPreparado {
  usuarioIds: string[];
  tipo: TipoNotificacion;
  titulo: string;
  cuerpo: string | null;
  enlace: string | null;
  /** Salas a las que además se empuja en vivo. */
  salas: string[];
}

/**
 * Reparte los avisos de todos los eventos del sistema.
 *
 * Es el consumidor que cierra el circuito entre portales. Está aquí y no
 * dentro de cada caso de uso porque así `calificacion` no necesita saber que
 * existen los apoderados ni el WebSocket: publica su evento y sigue.
 *
 * Dos garantías:
 *
 *  · **Idempotente.** Cada notificación lleva el id del evento que la originó y
 *    hay un único sobre `(usuario, origen_evento)`. La bandeja de salida
 *    entrega *al menos una vez*, así que sin eso un reintento duplicaría el
 *    aviso en la bandeja del apoderado.
 *  · **Primero la base, después el socket.** Se escribe y luego se empuja. Si
 *    se hiciera al revés y fallara la escritura, habría un aviso emergente de
 *    algo que no está en ninguna bandeja.
 */
@Injectable()
@ManejaEventos()
export class RepartoManejador implements ManejadorEvento {
  private readonly log = new Logger('Reparto');

  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.ActividadPublicada,
    EVENTOS.EntregaRecibida,
    EVENTOS.EntregaCalificada,
    EVENTOS.AsistenciaRegistrada,
    EVENTOS.CargoGenerado,
    EVENTOS.PagoRegistrado,
  ];

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly tiempoReal: TiempoRealService,
    private readonly cache: CacheService,
  ) {}

  async manejar(evento: EventoDominio): Promise<void> {
    const aviso = await this.prepararAviso(evento);
    if (!aviso || aviso.usuarioIds.length === 0) return;

    await this.guardar(evento, aviso);

    /* Ya en la base: ahora se empuja. Quien no esté conectado lo verá en su
       bandeja al abrir el portal. */
    for (const sala of aviso.salas) {
      this.tiempoReal.emitir(sala, 'notificacion', {
        tipo: aviso.tipo,
        titulo: aviso.titulo,
        enlace: aviso.enlace,
      });
    }

    /* El contador de la campana queda obsoleto. */
    await Promise.all(
      aviso.usuarioIds.map((id) =>
        this.cache.invalidar('notificacion.repartida', { usuario: id }),
      ),
    );
  }

  /** Resuelve destinatarios y texto según el tipo de evento. */
  private async prepararAviso(
    evento: EventoDominio,
  ): Promise<AvisoPreparado | null> {
    const carga = evento.carga as Record<
      string,
      string | number | boolean | null
    >;

    switch (evento.tipo) {
      case EVENTOS.ActividadPublicada: {
        const aulaId = String(carga.aulaId ?? '');
        if (!aulaId) return null;
        const usuarioIds = await this.usuariosDelAula(aulaId);

        return {
          usuarioIds,
          tipo: 'nueva_actividad',
          titulo: `Nueva ${this.nombreTipo(String(carga.tipo))}: ${String(carga.titulo)}`,
          cuerpo: carga.cierraEn
            ? `Cierra el ${this.fechaCorta(String(carga.cierraEn))}`
            : null,
          enlace: `/clases/${String(carga.asignacionId)}`,
          salas: [SALA.aula(aulaId)],
        };
      }

      case EVENTOS.EntregaRecibida: {
        /* Al docente, no al alumno: el alumno ya sabe que entregó. */
        const docenteId = await this.docenteDeAsignacion(
          String(carga.asignacionId ?? ''),
        );
        if (!docenteId) return null;

        return {
          usuarioIds: [docenteId],
          tipo: 'entrega_recibida',
          titulo: 'Tienes una entrega por revisar',
          cuerpo: carga.tardia ? 'Se entregó fuera de plazo' : null,
          enlace: `/tareas/${String(carga.actividadId)}`,
          salas: [SALA.usuario(docenteId)],
        };
      }

      case EVENTOS.EntregaCalificada: {
        /* Al alumno y a sus apoderados vigentes: es el paso que conecta el
           portal del docente con el de la familia. */
        const alumnoId = String(carga.alumnoId ?? '');
        if (!alumnoId) return null;
        const usuarioIds = await this.usuariosDelAlumnoYApoderados(alumnoId);

        return {
          usuarioIds,
          tipo: 'nota_disponible',
          titulo: `Nota disponible: ${String(carga.titulo)}`,
          cuerpo: `Obtuvo ${String(carga.nota)} de 20`,
          enlace: `/notas`,
          salas: usuarioIds.map((id) => SALA.usuario(id)),
        };
      }

      case EVENTOS.AsistenciaRegistrada: {
        const alumnoId = String(carga.alumnoId ?? '');
        if (!alumnoId) return null;
        /* Solo a los apoderados: avisar al alumno de que faltó no aporta nada. */
        const usuarioIds = await this.usuariosApoderadosDe(alumnoId);

        const esFalta = carga.estado === 'falta';
        return {
          usuarioIds,
          tipo: 'falta_registrada',
          titulo: esFalta
            ? 'Su hijo no asistió hoy'
            : 'Su hijo llegó tarde hoy',
          cuerpo: `Registrado el ${this.fechaCorta(String(carga.fecha))}`,
          enlace: `/horario`,
          salas: usuarioIds.map((id) => SALA.usuario(id)),
        };
      }

      case EVENTOS.CargoGenerado:
      case EVENTOS.PagoRegistrado: {
        /* Un cargo puede venir para una matrícula o, si administración lo
           cargó a todo el colegio, para un lote entero en un solo evento. */
        const matriculaIds = Array.isArray(carga.matriculaIds)
          ? carga.matriculaIds.filter(
              (id): id is string => typeof id === 'string',
            )
          : typeof carga.matriculaId === 'string'
            ? [carga.matriculaId]
            : [];
        if (matriculaIds.length === 0) return null;
        const usuarioIds = [
          ...new Set(
            (
              await Promise.all(
                matriculaIds.map((id) =>
                  this.usuariosApoderadosDeMatricula(id),
                ),
              )
            ).flat(),
          ),
        ];

        const esPago = evento.tipo === EVENTOS.PagoRegistrado;
        /* El cronograma no trae concepto —son las pensiones del año—; un
           cargo puesto a mano sí, y el aviso dice qué es y cuánto. */
        const concepto =
          typeof carga.concepto === 'string' ? carga.concepto : null;
        return {
          usuarioIds,
          tipo: esPago ? 'pago_registrado' : 'pago_pendiente',
          titulo: esPago
            ? 'Registramos su pago'
            : concepto
              ? 'Tiene un nuevo cargo por pagar'
              : 'Nuevas pensiones disponibles',
          cuerpo: esPago
            ? `Por S/ ${String(carga.monto)}`
            : concepto
              ? `${concepto} · S/ ${Number(carga.monto).toFixed(2)}`
              : null,
          enlace: '/pagos',
          salas: usuarioIds.map((id) => SALA.usuario(id)),
        };
      }

      default:
        return null;
    }
  }

  /**
   * Inserta los avisos.
   *
   * `ON CONFLICT DO NOTHING` sobre `(usuario, origen_evento)` es lo que hace
   * idempotente al reparto, y se inserta en lote porque una sección son treinta
   * y cinco filas: treinta y cinco viajes a la base por cada tarea publicada
   * sería el cuello de botella del pico de las ocho.
   */
  private async guardar(
    evento: EventoDominio,
    aviso: AvisoPreparado,
  ): Promise<void> {
    const valores: unknown[] = [];
    const marcadores: string[] = [];

    aviso.usuarioIds.forEach((usuarioId, i) => {
      const base = i * 7;
      marcadores.push(
        `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`,
      );
      valores.push(
        uuidv7(),
        usuarioId,
        aviso.tipo,
        aviso.titulo,
        aviso.cuerpo,
        aviso.enlace,
        evento.agregadoId,
      );
    });

    await this.bd.consultar(
      `INSERT INTO notificaciones
         (id, usuario_id, tipo, titulo, cuerpo, enlace, origen_evento_id)
       VALUES ${marcadores.join(', ')}
       ON CONFLICT DO NOTHING`,
      valores,
    );

    this.log.debug(`${aviso.usuarioIds.length} aviso(s) de ${evento.tipo}`);
  }

  // ── Resolución de destinatarios ─────────────────────────

  /** Alumnos matriculados en el aula, más sus apoderados vigentes. */
  private async usuariosDelAula(aulaId: string): Promise<string[]> {
    const filas: { usuario_id: string }[] = await this.bd.consultar(
      `SELECT DISTINCT u.id AS usuario_id
         FROM matriculas m
         JOIN alumnos al  ON al.id = m.alumno_id
         JOIN usuarios u  ON u.id = al.usuario_id
        WHERE m.aula_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL`,
      [aulaId],
    );
    return filas.map((f) => f.usuario_id);
  }

  private async usuariosDelAlumnoYApoderados(
    alumnoId: string,
  ): Promise<string[]> {
    const filas: { usuario_id: string }[] = await this.bd.consultar(
      `SELECT u.id AS usuario_id
         FROM alumnos al
         JOIN usuarios u ON u.id = al.usuario_id
        WHERE al.id = $1
       UNION
       SELECT u.id
         FROM apoderado_alumno v
         JOIN apoderados ap ON ap.id = v.apoderado_id
         JOIN usuarios u    ON u.id = ap.usuario_id
        WHERE v.alumno_id = $1
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)`,
      [alumnoId],
    );
    return filas.map((f) => f.usuario_id);
  }

  private async usuariosApoderadosDe(alumnoId: string): Promise<string[]> {
    const filas: { usuario_id: string }[] = await this.bd.consultar(
      `SELECT u.id AS usuario_id
         FROM apoderado_alumno v
         JOIN apoderados ap ON ap.id = v.apoderado_id
         JOIN usuarios u    ON u.id = ap.usuario_id
        WHERE v.alumno_id = $1
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)`,
      [alumnoId],
    );
    return filas.map((f) => f.usuario_id);
  }

  private async usuariosApoderadosDeMatricula(
    matriculaId: string,
  ): Promise<string[]> {
    const filas: { usuario_id: string }[] = await this.bd.consultar(
      `SELECT u.id AS usuario_id
         FROM matriculas m
         JOIN apoderado_alumno v ON v.alumno_id = m.alumno_id
         JOIN apoderados ap      ON ap.id = v.apoderado_id
         JOIN usuarios u         ON u.id = ap.usuario_id
        WHERE m.id = $1
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)`,
      [matriculaId],
    );
    return filas.map((f) => f.usuario_id);
  }

  private async docenteDeAsignacion(
    asignacionId: string,
  ): Promise<string | null> {
    if (!asignacionId) return null;
    const filas: { usuario_id: string }[] = await this.bd.consultar(
      `SELECT u.id AS usuario_id
         FROM asignaciones a
         JOIN docentes d ON d.id = a.docente_id
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE a.id = $1`,
      [asignacionId],
    );
    return filas[0]?.usuario_id ?? null;
  }

  private nombreTipo(tipo: string): string {
    if (tipo === 'evaluacion') return 'evaluación';
    if (tipo === 'foro') return 'discusión';
    return 'tarea';
  }

  private fechaCorta(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return iso;
    return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
  }
}
