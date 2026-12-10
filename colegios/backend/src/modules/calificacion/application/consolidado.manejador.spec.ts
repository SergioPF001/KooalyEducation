import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { CalificacionService } from './calificacion.service';
import { ConsolidadoManejador } from './consolidado.manejador';

describe('ConsolidadoManejador: tareas calificadas en el promedio', () => {
  const asignacionId = '00000000-0000-4000-8000-000000000001';
  const calificacion = {
    recalcularConsolidado: jest.fn(),
    recalcularSeccion: jest.fn().mockResolvedValue(3),
    tareasCuentan: jest.fn(),
  };
  const manejador = new ConsolidadoManejador(
    calificacion as unknown as CalificacionService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('al incluir o sacar las tareas rehace el promedio de toda la sección', async () => {
    await manejador.manejar(
      evento(EVENTOS.TareasEnPromedioActualizadas, 'asignacion', asignacionId, {
        asignacionId,
        incluidas: true,
      }),
    );
    expect(calificacion.recalcularSeccion).toHaveBeenCalledWith(asignacionId);
    expect(calificacion.tareasCuentan).not.toHaveBeenCalled();
  });

  it.each([
    EVENTOS.ActividadEliminada,
    EVENTOS.ActividadDespublicada,
    EVENTOS.ActividadActualizada,
    EVENTOS.ActividadPublicada,
  ])('%s rehace la sección solo si sus tareas cuentan', async (tipo) => {
    calificacion.tareasCuentan.mockResolvedValueOnce(false);
    await manejador.manejar(
      evento(tipo, 'actividad', 'a', { actividadId: 'a', asignacionId }),
    );
    expect(calificacion.recalcularSeccion).not.toHaveBeenCalled();

    calificacion.tareasCuentan.mockResolvedValueOnce(true);
    await manejador.manejar(
      evento(tipo, 'actividad', 'a', { actividadId: 'a', asignacionId }),
    );
    expect(calificacion.recalcularSeccion).toHaveBeenCalledWith(asignacionId);
  });

  it('calificar una entrega sigue rehaciendo solo el promedio de ese alumno', async () => {
    await manejador.manejar(
      evento(EVENTOS.EntregaCalificada, 'calificacion', 'c', {
        alumnoId: 'al',
        cursoId: 'cu',
        periodoId: 'pe',
        asignacionId,
      }),
    );
    expect(calificacion.recalcularConsolidado).toHaveBeenCalledWith({
      alumnoId: 'al',
      cursoId: 'cu',
      periodoId: 'pe',
    });
    expect(calificacion.recalcularSeccion).not.toHaveBeenCalled();
  });
});
