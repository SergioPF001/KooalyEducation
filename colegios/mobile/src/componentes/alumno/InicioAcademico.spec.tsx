import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useActividades } from '@/datos/alumno';
import type { ActividadEstado } from '@/datos/alumno/actividades';
import { InicioAcademico } from './InicioAcademico';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children, cabecera }: { children: import('react').ReactNode; cabecera: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{cabecera}{children}</View>;
  },
}));
jest.mock('./CursosAlumno', () => ({ CursosAlumno: () => null }));
jest.mock('./TareasAlumno', () => ({ TareasAlumno: () => null }));
jest.mock('./NotasAlumno', () => ({ NotasAlumno: () => null }));
jest.mock('@/datos/alumno', () => ({ useActividades: jest.fn(() => ({ actividades: [] })) }));

const conEstados = (...estados: ActividadEstado[]) =>
  jest.mocked(useActividades).mockReturnValue({
    actividades: estados.map((estado, i) => ({ id: String(i), estado })),
  } as unknown as ReturnType<typeof useActividades>);

it('abre cada nueva ventana desde Mis cursos', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  await render(<InicioAcademico />);
  /* El carné ya no tiene acceso en la cabecera. */
  expect(screen.queryByRole('button', { name: 'Carné digital' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Actividades semanales' }));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/actividades-semanales');
  await fireEvent.press(screen.getByRole('button', { name: 'Nexa IA' }));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/nexa');
});

it('marca en la carta cuántas actividades semanales siguen pendientes', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  conEstados('Pendiente', 'Por vencer', 'Programado', 'Sin entregar', 'Entregado');
  await render(<InicioAcademico />);
  expect(screen.getByRole('button', { name: 'Actividades semanales, 2 pendientes' })).toBeTruthy();
  /* El número es solo visual: el lector de pantalla ya lo oye en la etiqueta. */
  expect(screen.getByText('2', { includeHiddenElements: true })).toBeTruthy();
});

it('muestra 9+ cuando faltan más de nueve, y nada cuando no falta ninguna', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  conEstados(...Array<ActividadEstado>(12).fill('Pendiente'));
  const { rerender } = await render(<InicioAcademico />);
  expect(screen.getByText('9+', { includeHiddenElements: true })).toBeTruthy();

  conEstados('Entregado', 'Programado');
  await rerender(<InicioAcademico />);
  expect(screen.getByRole('button', { name: 'Actividades semanales' })).toBeTruthy();
  expect(screen.queryByText('9+', { includeHiddenElements: true })).toBeNull();
});

it.each([
  ['tareas', 'Mis tareas'],
  ['notas', 'Mis notas'],
])('%s lleva los mismos accesos que Mis cursos', async (seccion, titulo) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ seccion });
  conEstados();
  await render(<InicioAcademico />);
  expect(screen.getByRole('header', { name: titulo })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Actividades semanales' }));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/actividades-semanales');
  await fireEvent.press(screen.getByRole('button', { name: 'Nexa IA' }));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/nexa');
});
