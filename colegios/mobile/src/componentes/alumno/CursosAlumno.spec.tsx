import { fireEvent, render, screen } from '@testing-library/react-native';
import { useCursosInicio } from '@/datos/alumno';
import type { CursoInicio } from '@/datos/alumno';
import { CursosAlumno } from './CursosAlumno';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/componentes/portal/Cartelera', () => ({
  Cartelera: () => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text>Anuncio del colegio</Text>;
  },
}));
jest.mock('@/componentes/portal/EnVivo', () => ({ EtiquetaEnVivo: () => null, PuntoLatiendo: () => null }));
jest.mock('@/componentes/portal/Hoja', () => ({
  Hoja: ({ visible, children }: { visible: boolean; children: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return visible ? <View>{children}</View> : null;
  },
}));
jest.mock('@/datos/alumno', () => ({
  useCursosInicio: jest.fn(),
  useActividades: () => ({ actividades: [], cargando: false, refrescando: false }),
}));

beforeEach(() => {
  const curso = (id: string, estado: CursoInicio['estado'], progreso: number, anio: number) =>
    ({
      id,
      titulo: id,
      estado,
      progreso,
      anio,
      inscripcion: 1,
      profesor: 'Lucía Ramírez',
      enVivo: null,
    }) as CursoInicio;
  jest
    .mocked(useCursosInicio)
    .mockReturnValue({
      cursos: [
        curso('Actual', 'En Vivo', 30, new Date().getFullYear()),
        curso('Completado', 'Terminado', 100, new Date().getFullYear()),
        curso('Anterior', 'Terminado', 100, 2024),
      ],
      cargando: false,
    refrescando: false,
      error: null,
      recargar: jest.fn(),
    });
});

it('ofrece En vivo/Todos, incluye finalizados y conserva el filtro de periodo en Filtros', async () => {
  await render(<CursosAlumno />);
  expect(screen.getByText('Anuncio del colegio')).toBeTruthy();
  expect(screen.queryByText('Actividades semanales')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cursando' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Finalizado' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Completado' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'En vivo' }));
  expect(screen.getByRole('link', { name: 'Actual' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Completado' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros de cursos' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Todos los periodos' }));
  expect(screen.getByRole('link', { name: 'Anterior' })).toBeTruthy();
});
