import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSesion } from '@/sesion/ProveedorSesion';
import { InicioPortal } from './InicioPortal';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));
jest.mock('./Pagina', () => ({
  Pagina: ({ children, cabecera }: { children: import('react').ReactNode; cabecera: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <View>
        {cabecera}
        {children}
      </View>
    );
  },
}));
jest.mock('@/componentes/docente/CursosDocente', () => ({ CursosDocente: () => null }));
jest.mock('@/componentes/docente/ActividadesDocente', () => ({ ActividadesDocente: () => null }));
jest.mock('@/componentes/docente/CalificacionesDocente', () => ({ CalificacionesDocente: () => null }));
jest.mock('@/componentes/apoderado/CursosApoderado', () => ({ CursosApoderado: () => null }));
jest.mock('@/componentes/apoderado/NotasApoderado', () => ({ NotasApoderado: () => null }));
jest.mock('@/componentes/apoderado/PagosApoderado', () => ({ PagosApoderado: () => null }));
jest.mock('@/componentes/apoderado/SelectorHijo', () => ({ SelectorHijo: () => null }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(useSesion).mockReturnValue({ actor: { roles: ['docente'] } } as ReturnType<typeof useSesion>);
});

it('profesores cambia de sección sin apilar otra página y abre Nexa y la semana en su portal', async () => {
  const vista = await render(<InicioPortal portal="docente" />);
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Actividades' }));
  expect(router.setParams).toHaveBeenLastCalledWith({ seccion: 'actividades' });
  expect(router.push).not.toHaveBeenCalled();
  jest.mocked(useLocalSearchParams).mockReturnValue({ seccion: 'actividades' });
  await vista.rerender(<InicioPortal portal="docente" />);
  expect(screen.getByRole('header', { name: 'Mis actividades' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Actividades semanales' }));
  expect(router.push).toHaveBeenLastCalledWith('/docente/actividades-semanales');
  await fireEvent.press(screen.getByRole('button', { name: 'Nexa IA' }));
  expect(router.push).toHaveBeenLastCalledWith('/docente/nexa');
  jest.mocked(useLocalSearchParams).mockReturnValue({ seccion: 'notas' });
  await vista.rerender(<InicioPortal portal="docente" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Actividades semanales' }));
  expect(router.push).toHaveBeenLastCalledWith('/docente/actividades-semanales');
});

it('padres mantiene Notas y Pagos en Inicio, con enlaces de su propio portal', async () => {
  const vista = await render(<InicioPortal portal="apoderado" />);
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Actividades semanales' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Pagos' }));
  expect(router.setParams).toHaveBeenLastCalledWith({ seccion: 'pagos' });
  jest.mocked(useLocalSearchParams).mockReturnValue({ seccion: 'pagos' });
  await vista.rerender(<InicioPortal portal="apoderado" />);
  expect(screen.getByRole('header', { name: 'Pagos' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Nexa IA' }));
  expect(router.push).toHaveBeenLastCalledWith('/apoderado/nexa');
});

it('el escáner de asistencia no se repite en Inicio aunque haya delegación: vive en Mi horario', async () => {
  jest
    .mocked(useSesion)
    .mockReturnValue({ actor: { roles: ['docente', 'admin_asistencia'] } } as ReturnType<typeof useSesion>);
  await render(<InicioPortal portal="docente" />);
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Actividades semanales' }));
  expect(router.push).toHaveBeenLastCalledWith('/docente/actividades-semanales');
});
