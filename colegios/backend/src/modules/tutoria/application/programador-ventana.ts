import {
  Injectable,
  Logger,
  Optional,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { COLAS } from '../../../shared/colas/colas.module';
import {
  EVENTOS,
  ManejaEventos,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';
import { VentanaComentariosService } from './ventana-comentarios.service';

/** Todos los días a las 00:00, en la hora del colegio. */
const PATRON_DIARIO = '0 0 * * *';
const ZONA = 'America/Lima';
const TRABAJO = 'recalcular-ventana-comentarios';

/**
 * El trabajador: recalcula la ventana cuando la cola se lo pide.
 *
 * Corre en segundo plano, fuera de cualquier petición. Con varias instancias
 * del backend, BullMQ entrega cada disparo a una sola.
 */
@Processor(COLAS.Calendario)
export class TrabajadorVentana extends WorkerHost {
  constructor(private readonly ventana: VentanaComentariosService) {
    super();
  }

  /** Lo que devuelve queda en el trabajo completado: cuántos colegios abrieron. */
  async process(): Promise<{ abiertas: number }> {
    const resultado = await this.ventana.recalcular();
    return { abiertas: [...resultado.values()].filter(Boolean).length };
  }
}

/**
 * Programa el trabajo diario de la ventana de comentarios.
 *
 * Con colas activas, registra en BullMQ un planificador `0 0 * * *` en hora de
 * Lima —queda en Redis, así que no se duplica aunque arranquen varias
 * instancias— y encola un cálculo inmediato para no esperar a la primera
 * medianoche. Sin colas —un entorno de desarrollo sin workers—, hace lo mismo
 * con un temporizador del propio proceso.
 */
@Injectable()
export class ProgramadorVentana
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly log = new Logger('ProgramadorVentana');
  private temporizador: NodeJS.Timeout | null = null;

  constructor(
    private readonly ventana: VentanaComentariosService,
    @Optional() @InjectQueue(COLAS.Calendario) private readonly cola?: Queue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.cola) {
      try {
        await this.cola.upsertJobScheduler(
          'ventana-comentarios-diaria',
          { pattern: PATRON_DIARIO, tz: ZONA },
          { name: TRABAJO },
        );
        await this.cola.add(TRABAJO, {}, { removeOnComplete: true });
        this.log.log(`Trabajo diario programado (${PATRON_DIARIO}, ${ZONA})`);
        return;
      } catch (problema) {
        this.log.warn(`No se pudo programar en la cola: ${String(problema)}`);
      }
    }

    /* Sin cola: el mismo trabajo, en este proceso. */
    void this.ventana.recalcular().catch(() => undefined);
    this.programarMedianoche();
  }

  onApplicationShutdown(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
  }

  /** Espera hasta la próxima medianoche de Lima, recalcula y vuelve a esperar. */
  private programarMedianoche(): void {
    const ahora = new Date();
    /* Lima no tiene horario de verano: siempre UTC−5. */
    const limaAhora = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
    const proxima = Date.UTC(
      limaAhora.getUTCFullYear(),
      limaAhora.getUTCMonth(),
      limaAhora.getUTCDate() + 1,
      5,
      0,
      5,
    );
    this.temporizador = setTimeout(() => {
      void this.ventana.recalcular().catch(() => undefined);
      this.programarMedianoche();
    }, proxima - ahora.getTime());
    this.temporizador.unref();
  }
}

/**
 * Cuando el colegio cambia las fechas de sus periodos, la ventana se
 * recalcula en el acto: si acercó el cierre, el aviso tiene que salir hoy y
 * no mañana a medianoche.
 */
@Injectable()
@ManejaEventos()
export class RecalculoPorPeriodos implements ManejadorEvento {
  readonly atiende: readonly TipoEvento[] = [EVENTOS.PeriodosActualizados];

  constructor(private readonly ventana: VentanaComentariosService) {}

  async manejar(): Promise<void> {
    await this.ventana.recalcular();
  }
}
