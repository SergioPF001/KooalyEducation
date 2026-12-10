import { Injectable, Logger } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import {
  SALA,
  TiempoRealService,
} from '../../../shared/tiempo-real/tiempo-real.service';
import { sincronizarGrupoDeAula } from './grupos-de-aula';

/**
 * Mantiene el grupo de mensajería de cada aula al día con el aula.
 *
 * Crear un aula abre su grupo; matricular, trasladar o retirar a un alumno
 * lo suma o lo saca; cambiar el tutor cambia quién está; renombrar el aula
 * renombra el grupo, y eliminarla lo retira. Escucha los eventos y no se
 * llama desde matrícula: el aula no sabe que existe la mensajería.
 *
 * Cada evento vuelve a calcular el grupo entero en vez de aplicar el cambio
 * suelto, así un reintento del despachador o dos eventos seguidos dejan lo
 * mismo. Quien entra o sale recibe `chats:cambio` en su canal personal: su
 * lista de chats se refresca sola.
 */
@Injectable()
@ManejaEventos()
export class GruposDeAulaManejador implements ManejadorEvento {
  private readonly log = new Logger('GruposDeAula');

  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.AulaCreada,
    EVENTOS.AulaActualizada,
    EVENTOS.AulaEliminada,
    EVENTOS.MatriculaConfirmada,
    EVENTOS.MatriculaTrasladada,
    EVENTOS.MatriculaRetirada,
  ];

  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly tiempoReal: TiempoRealService,
  ) {}

  async manejar(evento: EventoDominio): Promise<void> {
    const carga = evento.carga;
    const aulas = [carga.aulaId, carga.aulaOrigenId, carga.aulaDestinoId]
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
      .filter((id, i, lista) => lista.indexOf(id) === i);

    for (const aulaId of aulas) {
      const { conversacionId, afectados } = await this.uow.ejecutar((gestor) =>
        sincronizarGrupoDeAula(gestor, aulaId),
      );
      if (afectados.length === 0) continue;

      this.log.log(
        `Grupo del aula ${aulaId}: ${afectados.length} participante(s) actualizados`,
      );
      this.tiempoReal.emitirAVarias(
        afectados.map((id) => SALA.usuario(id)),
        'chats:cambio',
        { conversacionId },
      );
      await Promise.all(
        afectados.map((usuario) =>
          this.cache.invalidar('mensaje.enviado', { usuario }),
        ),
      );
    }
  }
}
