import { Inject, Injectable } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../eventos/evento-dominio';
import { SALA, TiempoRealService } from './tiempo-real.service';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';

/**
 * Reemite a la sala de la asignación cualquier cambio de material, actividad
 * o anuncio, para que las pestañas abiertas se refresquen solas.
 *
 * No escribe nada en base —solo avisa—, así que reemitir de más por un
 * reintento del despachador es inofensivo: el frontend solo vuelve a pedir lo
 * que ya tiene. Por eso no hace falta ninguna comprobación de idempotencia
 * aquí, a diferencia de `RepartoManejador`, que sí persiste algo.
 */
@Injectable()
@ManejaEventos()
export class CambiosMaterialManejador implements ManejadorEvento {
  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.ContenidoUnidadCreada,
    EVENTOS.ContenidoUnidadRenombrada,
    EVENTOS.ContenidoUnidadEliminada,
    EVENTOS.ContenidoLeccionCreada,
    EVENTOS.ContenidoLeccionEditada,
    EVENTOS.ContenidoLeccionPublicada,
    EVENTOS.ContenidoLeccionEliminada,
    EVENTOS.ContenidoCuerpoGuardado,
    EVENTOS.AnuncioCreado,
    EVENTOS.AnuncioEditado,
    EVENTOS.AnuncioPublicado,
    EVENTOS.AnuncioEliminado,
    EVENTOS.ActividadCreada,
    EVENTOS.ActividadActualizada,
    EVENTOS.ActividadPublicada,
    EVENTOS.ActividadDespublicada,
    EVENTOS.ActividadEliminada,
    EVENTOS.CuestionarioGuardado,
    EVENTOS.EntregaRecibida,
    EVENTOS.EntregaCalificada,
  ];

  constructor(
    private readonly tiempoReal: TiempoRealService,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
  ) {}

  async manejar(evento: EventoDominio): Promise<void> {
    const carga = evento.carga;
    const asignacionId = carga.asignacionId;
    if (typeof asignacionId !== 'string' || !asignacionId) {
      return;
    }

    this.tiempoReal.emitir(SALA.asignacion(asignacionId), 'material:cambio', {
      tipo: evento.tipo,
      asignacionId,
      ...(typeof carga.leccionId === 'string'
        ? { leccionId: carga.leccionId }
        : {}),
      ...(typeof carga.unidadId === 'string'
        ? { unidadId: carga.unidadId }
        : {}),
      ...(typeof carga.actividadId === 'string'
        ? { actividadId: carga.actividadId }
        : {}),
      ...(typeof carga.anuncioId === 'string'
        ? { anuncioId: carga.anuncioId }
        : {}),
      actorId: evento.actorId,
    });

    /* Además de avisar a la sala de la asignación (para quien tenga el curso
       abierto), se avisa al canal personal del alumno calificado: es lo que
       permite que la pantalla de notas se refresque sola aunque no tenga
       ningún curso abierto en ese momento.
       La sala personal está indexada por `usuarioId` (con el que el socket se
       autentica y se une al conectar), no por `alumnoId` —el id del perfil de
       alumno, una fila aparte en `alumnos`—: hay que resolver uno a partir del
       otro antes de emitir, o el aviso sale a una sala vacía. */
    if (
      evento.tipo === EVENTOS.EntregaCalificada &&
      typeof carga.alumnoId === 'string'
    ) {
      const [fila] = await this.bd.consultar<{ usuario_id: string }>(
        'SELECT usuario_id FROM alumnos WHERE id = $1',
        [carga.alumnoId],
      );

      if (fila) {
        this.tiempoReal.emitir(SALA.usuario(fila.usuario_id), 'nota:cambio', {
          tipo: evento.tipo,
          alumnoId: carga.alumnoId,
          ...(typeof carga.cursoId === 'string'
            ? { cursoId: carga.cursoId }
            : {}),
          ...(typeof carga.periodoId === 'string'
            ? { periodoId: carga.periodoId }
            : {}),
          asignacionId,
          ...(typeof carga.actividadId === 'string'
            ? { actividadId: carga.actividadId }
            : {}),
          ...(typeof carga.nota === 'number' ? { nota: carga.nota } : {}),
          actorId: evento.actorId,
        });
      }
    }
  }
}
