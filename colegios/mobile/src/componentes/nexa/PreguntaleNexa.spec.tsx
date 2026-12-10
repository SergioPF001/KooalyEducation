import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useSesion } from '@/sesion/ProveedorSesion';
import { usePreferenciaTema } from '@/tema/preferencia';
import { coloresClaro, coloresOscuro } from '@/tema/tokens.generados';
import { PreguntaleNexa } from './PreguntaleNexa';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: jest.fn(() => 'claro') }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(usePreferenciaTema).mockReturnValue('claro');
});

it.each(['alumno', 'docente', 'apoderado'] as const)('los dos accesos abren el chat del portal %s listo para escribir', async portal => {
  jest.mocked(useSesion).mockReturnValue({ portal } as ReturnType<typeof useSesion>);
  await render(<PreguntaleNexa />);
  await fireEvent.press(screen.getByRole('button', { name: 'Pregúntale a Nexa' }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: `/${portal}/nexa`, params: { escribir: '1' } });
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir Nexa desde el botón de voz' }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: `/${portal}/nexa`, params: { escribir: '1' } });
  expect(router.push).toHaveBeenCalledTimes(2);
});

it('usa el azul y la superficie del tema también al cambiar a oscuro', async () => {
  jest.mocked(useSesion).mockReturnValue({ portal: 'alumno' } as ReturnType<typeof useSesion>);
  const vista = await render(<PreguntaleNexa />);
  expect(screen.getByText('Pregúntale a Nexa')).toHaveStyle({ color: coloresClaro.onSurfaceVariant });
  expect(screen.getByRole('button', { name: 'Abrir Nexa desde el botón de voz' })).toHaveStyle({ backgroundColor: coloresClaro.primaryContainer });
  jest.mocked(usePreferenciaTema).mockReturnValue('oscuro');
  await vista.rerender(<PreguntaleNexa />);
  expect(screen.getByText('Pregúntale a Nexa')).toHaveStyle({ color: coloresOscuro.onSurfaceVariant });
  expect(screen.getByRole('button', { name: 'Abrir Nexa desde el botón de voz' })).toHaveStyle({ backgroundColor: coloresOscuro.primaryContainer });
});

it('no muestra un acceso de alumno al cerrar la sesión', async () => {
  jest.mocked(useSesion).mockReturnValue({ portal: null } as ReturnType<typeof useSesion>);
  await render(<PreguntaleNexa />);
  expect(screen.queryByRole('button', { name: 'Pregúntale a Nexa' })).toBeNull();
});
