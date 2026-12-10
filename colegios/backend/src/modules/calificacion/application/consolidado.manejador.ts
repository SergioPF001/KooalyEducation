import { Injectable, Logger } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';
import { CalificacionService } from './calificacion.service';

/** Lo que lleva `EntregaCalificada`. */
interface CargaCalificada {
  alumnoId: string;
  cursoId: string;
  periodoId: string;
}

/**
 * Lo que cambia el conjunto de tareas que pueden contar para el promedio:
 * que el docente las incluya o las saque, o que una tarea aparezca,
 * desaparezca o cambie. Todos llevan la asignación.
 */
const CAMBIAN_LAS_TAREAS: readonly TipoEvento[] = [
  EVENTOS.TareasEnPromedioActualizadas,
  EVENTOS.ActividadPublicada,
  EVENTOS.ActividadActualizada,
  EVENTOS.ActividadDespublicada,
  EVENTOS.ActividadEliminada,
];

/**
 * Rehace el consolidado cuando se califica una entrega.
 *
 * Va como consumidor de evento y no dentro del caso de uso por dos razones: el
 * docente no tiene por qué esperar al recálculo para ver que su nota se
 * guardó, y calificar treinta entregas seguidas dispararía treinta recálculos
 * dentro de la petición.
 *
 * Es idempotente porque tiene que serlo: la bandeja de salida garantiza *al
 * menos una* entrega, no exactamente una, así que este manejador se ejecutará
 * dos veces alguna vez. El recálculo parte de cero y termina en el mismo
 * resultado, así que repetirlo no rompe nada.
 */
@Injectable()
@ManejaEventos()
export class ConsolidadoManejador implements ManejadorEvento {
  private readonly log = new Logger('Consolidado');

  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.EntregaCalificada,
    ...CAMBIAN_LAS_TAREAS,
  ];

  constructor(private readonly calificacion: CalificacionService) {}

  async manejar(evento: EventoDominio): Promise<void> {
    if (CAMBIAN_LAS_TAREAS.includes(evento.tipo)) {
      await this.rehacerSeccion(evento);
      return;
    }

    const carga = evento.carga as unknown as CargaCalificada;

    if (!carga.alumnoId || !carga.cursoId || !carga.periodoId) {
      /* Un evento mal formado no debe bloquear la cola: se registra y se da
         por procesado, porque reintentarlo daría siempre el mismo resultado. */
      this.log.warn(
        `Evento ${evento.tipo} sin los datos necesarios: ${evento.agregadoId}`,
      );
      return;
    }

    await this.calificacion.recalcularConsolidado({
      alumnoId: carga.alumnoId,
      cursoId: carga.cursoId,
      periodoId: carga.periodoId,
    });
  }

  /**
   * Rehace el promedio de toda la sección. Una actividad que cambia solo
   * importa si sus tareas cuentan: si no, el promedio no las mira y no hay
   * nada que rehacer.
   */
  private async rehacerSeccion(evento: EventoDominio): Promise<void> {
    const asignacionId = evento.carga.asignacionId;
    if (typeof asignacionId !== 'string') return;
    if (
      evento.tipo !== EVENTOS.TareasEnPromedioActualizadas &&
      !(await this.calificacion.tareasCuentan(asignacionId))
    ) {
      return;
    }
    const recalculados =
      await this.calificacion.recalcularSeccion(asignacionId);
    this.log.log(
      `${evento.tipo}: ${recalculados} promedio(s) rehechos en la asignación ${asignacionId}`,
    );
  }
}
