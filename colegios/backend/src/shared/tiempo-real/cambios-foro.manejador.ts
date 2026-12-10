import { Injectable } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../eventos/evento-dominio';
import { SALA, TiempoRealService } from './tiempo-real.service';

/**
 * Avisa a la sala del aula de cualquier cambio en su foro.
 *
 * Sale de la bandeja de salida y no del caso de uso: así el aviso llega
 * cuando la transacción ya confirmó, y quien recarga al recibirlo encuentra
 * el dato. Emitir antes deja una ventana en la que el cliente pide un hilo
 * que todavía no existe.
 *
 * Solo avisa, no escribe: un reintento del despachador repite un aviso
 * inofensivo.
 */
@Injectable()
@ManejaEventos()
export class CambiosForoManejador implements ManejadorEvento {
  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.ForoPostPublicado,
    EVENTOS.ForoPostRespondido,
    EVENTOS.ForoVotoCambiado,
    EVENTOS.ForoPostFijado,
    EVENTOS.ForoPostEliminado,
    EVENTOS.ForoRespuestaEliminada,
  ];

  constructor(private readonly tiempoReal: TiempoRealService) {}

  manejar(evento: EventoDominio): Promise<void> {
    const { aulaId, postId } = evento.carga;
    if (typeof aulaId !== 'string' || typeof postId !== 'string') {
      return Promise.resolve();
    }

    this.tiempoReal.emitir(SALA.aula(aulaId), 'foro:cambio', {
      tipo: evento.tipo,
      postId,
      aulaId,
      actorId: evento.actorId,
    });
    return Promise.resolve();
  }
}
