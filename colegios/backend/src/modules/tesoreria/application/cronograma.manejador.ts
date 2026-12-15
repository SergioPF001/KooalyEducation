import { Injectable, Logger } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';
import { TesoreriaService } from './tesoreria.service';

/**
 * Genera el cronograma de pensiones al confirmar una matrícula.
 *
 * Es el segundo circuito que cruza módulos: `matricula` no sabe que existe
 * tesorería; publica su evento y aquí se reacciona. Idempotente porque el
 * único de la tabla de cargos lo garantiza, que es lo que permite que la
 * bandeja de salida entregue el evento más de una vez sin cobrar de más.
 */
@Injectable()
@ManejaEventos()
export class CronogramaManejador implements ManejadorEvento {
  private readonly log = new Logger('Cronograma');

  readonly atiende: readonly TipoEvento[] = [EVENTOS.MatriculaConfirmada];

  constructor(private readonly tesoreria: TesoreriaService) {}

  async manejar(evento: EventoDominio): Promise<void> {
    const carga = evento.carga as unknown as { matriculaId?: string };
    const matriculaId = carga.matriculaId ?? evento.agregadoId;
    if (!matriculaId) return;

    /* El año sale de la propia matrícula (su año lectivo), no del reloj. */
    const { generados } = await this.tesoreria.generarCronograma({
      matriculaId,
    });

    if (generados > 0) {
      this.log.log(
        `${generados} cargo(s) generados para la matrícula ${matriculaId}`,
      );
    }
  }
}
