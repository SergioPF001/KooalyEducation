import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useActividades } from '@/datos/alumno';
import type { Actividad, ActividadEstado } from '@/datos/alumno/actividades';
import { TareasAlumno } from './TareasAlumno';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/api/archivos', () => ({ fuenteArchivo: () => null }));
jest.mock('@/datos/alumno', () => ({
  useActividades: jest.fn(),
  useAhora: () => new Date('2026-11-05T12:00:00Z'),
  useHorario: () => ({ cursos: [{ id: 'curso', profesor: 'Lucía Ramírez' }] }),
}));

const actividad = (id: string, estado: ActividadEstado): Actividad => ({
  id,
  estado,
  titulo: id,
  curso: 'Matemática',
  asignacionId: 'curso',
  tipo: 'Tarea calificada',
  vence: '2026-11-10T18:00:00Z',
  ruta: `/alumno/curso/curso/tarea/${id}`,
});
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useActividades)
    .mockReturnValue({
      actividades: [
        actividad('Urgente', 'Por vencer'),
        actividad('Práctica', 'Pendiente'),
        actividad('Futura', 'Programado'),
        actividad('Atrasada', 'Sin entregar'),
        actividad('Presentada', 'Entregado'),
        actividad('Corregida', 'Calificado'),
      ],
      cargando: false,
      refrescando: false,
      error: null,
      recargar: jest.fn(),
      datos: [],
    });
});

it('muestra cada tarea en su estado, incluidas las urgentes y las calificadas', async () => {
  await render(<TareasAlumno />);
  expect(screen.getByRole('link', { name: 'Urgente' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Práctica' })).toBeTruthy();
  expect(screen.queryByText('Destacadas')).toBeNull();
  expect(screen.queryByText('Mis tareas')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Programadas' }));
  expect(screen.getByRole('link', { name: 'Futura' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Urgente' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Vencidas' }));
  expect(screen.getByRole('link', { name: 'Atrasada' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Entregadas' }));
  expect(screen.getByRole('link', { name: 'Presentada' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Corregida' })).toBeTruthy();
});
it('abre la tarea correspondiente al tocar su tarjeta completa', async () => {
  await render(<TareasAlumno />);
  await fireEvent.press(screen.getByRole('link', { name: 'Práctica' }));
  expect(router.push).toHaveBeenCalledWith('/alumno/curso/curso/tarea/Práctica');
});
