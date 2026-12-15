import {
  Injectable,
  Logger,
  Optional,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job, Queue } from 'bullmq';
import { COLAS } from '../../../shared/colas/colas.module';
import { TesoreriaService } from './tesoreria.service';

/** Todos los días a las 00:05, en la hora del colegio. */
const PATRON_DIARIO = '5 0 * * *';
const ZONA = 'America/Lima';
const TRABAJO = 'marcar-cargos-vencidos';

/**
 * El trabajador: marca los cargos vencidos cuando la cola se lo pide.
 *
 * Con varias instancias del backend, BullMQ entrega cada disparo a una sola.
 */
@Processor(COLAS.Tesoreria)
export class TrabajadorVencimientos extends WorkerHost {
  constructor(private readonly tesoreria: TesoreriaService) {
    super();
  }

  async process(trabajo: Job): Promise<{ marcados: number }> {
    if (trabajo.name !== TRABAJO) return { marcados: 0 };
    return { marcados: await this.tesoreria.marcarVencidos() };
  }
}

/**
 * Programa el marcado diario de cargos vencidos.
 *
 * `marcarVencidos` existía pero nadie lo llamaba: ningún cargo pasaba nunca a
 * «vencido», y todo lo que cuenta ese estado —el indicador «Vencido» de Pagos
 * y de Reportes, la lista de cargos vencidos— se quedaba en cero aunque
 * hubiera meses sin pagar.
 *
 * Con colas activas, registra en BullMQ un planificador diario en hora de
 * Lima —queda en Redis, así que no se duplica aunque arranquen varias
 * instancias— y encola una pasada inmediata. Sin colas, hace lo mismo con un
 * temporizador del propio proceso. El `UPDATE` es idempotente: correrlo dos
 * veces el mismo día no marca nada nuevo.
 */
@Injectable()
export class ProgramadorVencimientos
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly log = new Logger('ProgramadorVencimientos');
  private temporizador: NodeJS.Timeout | null = null;

  constructor(
    private readonly tesoreria: TesoreriaService,
    @Optional() @InjectQueue(COLAS.Tesoreria) private readonly cola?: Queue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.cola) {
      try {
        await this.cola.upsertJobScheduler(
          'cargos-vencidos-diario',
          { pattern: PATRON_DIARIO, tz: ZONA },
          { name: TRABAJO },
        );
        await this.cola.add(TRABAJO, {}, { removeOnComplete: true });
        this.log.log(`Marcado diario programado (${PATRON_DIARIO}, ${ZONA})`);
        return;
      } catch (problema) {
        this.log.warn(`No se pudo programar en la cola: ${String(problema)}`);
      }
    }

    /* Sin cola: el mismo trabajo, en este proceso. */
    void this.pasada();
    this.programarMedianoche();
  }

  onApplicationShutdown(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
  }

  private async pasada(): Promise<void> {
    try {
      const marcados = await this.tesoreria.marcarVencidos();
      if (marcados > 0)
        this.log.log(`${marcados} cargo(s) marcados como vencidos`);
    } catch (problema) {
      this.log.warn(`No se pudieron marcar los vencidos: ${String(problema)}`);
    }
  }

  /** Espera hasta la próxima 00:05 de Lima, marca y vuelve a esperar. */
  private programarMedianoche(): void {
    const ahora = new Date();
    /* Lima no tiene horario de verano: siempre UTC−5. */
    const limaAhora = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
    const proxima = Date.UTC(
      limaAhora.getUTCFullYear(),
      limaAhora.getUTCMonth(),
      limaAhora.getUTCDate() + 1,
      5,
      5,
      0,
    );
    this.temporizador = setTimeout(() => {
      void this.pasada();
      this.programarMedianoche();
    }, proxima - ahora.getTime());
    this.temporizador.unref();
  }
}
