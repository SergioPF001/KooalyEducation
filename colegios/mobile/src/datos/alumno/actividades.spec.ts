import { sigueEnPanelSemanal, type Actividad, type ActividadEstado } from './actividades';

const AHORA = new Date(2026, 10, 4, 12);
const hace = (dias: number) => new Date(AHORA.getTime() - dias * 24 * 3_600_000).toISOString();

const actividad = (estado: ActividadEstado, vence: string): Actividad => ({
  id: 'a-1',
  tipo: 'Tarea calificada',
  titulo: 'Informe',
  curso: 'Matemática',
  asignacionId: 'as-1',
  vence,
  estado,
  ruta: '/alumno',
});

describe('sigueEnPanelSemanal', () => {
  it.each([
    [1, true],
    [6.9, true],
    [7, false],
    [30, false],
  ])('una tarea sin entregar que cerró hace %s días: %s', (dias, esperado) => {
    expect(sigueEnPanelSemanal(actividad('Sin entregar', hace(dias)), AHORA)).toBe(esperado);
  });

  it.each<ActividadEstado>(['Pendiente', 'Por vencer', 'Programado'])('«%s» no se filtra por fecha', (estado) => {
    expect(sigueEnPanelSemanal(actividad(estado, hace(30)), AHORA)).toBe(true);
  });

  it('sin fecha de cierre legible, no la esconde', () => {
    expect(sigueEnPanelSemanal(actividad('Sin entregar', ''), AHORA)).toBe(true);
  });
});
