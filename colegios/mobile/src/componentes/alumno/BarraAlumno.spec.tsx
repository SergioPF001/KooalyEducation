import { fireEvent, render, screen } from '@testing-library/react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BarraAlumno } from './BarraAlumno';

jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
const navegar = jest.fn();
const emitir = jest.fn(() => ({ defaultPrevented: false }));
function props() {
  return {
    state: {
      index: 0,
      routes: [
        { key: 'inicio', name: 'index' },
        { key: 'cuenta', name: 'cuenta' },
      ],
    },
    descriptors: { inicio: { options: { title: 'Mis cursos' } }, cuenta: { options: { title: 'Cuenta' } } },
    emitter: { emit: emitir },
    navigateToTab: navegar,
    insets: { bottom: 24, top: 0, left: 0, right: 0 },
  } as unknown as BottomTabBarProps;
}
beforeEach(() => {
  jest.clearAllMocks();
  emitir.mockReturnValue({ defaultPrevented: false });
});
it('navega con la API de pestañas de Expo 58 y conserva la selección', async () => {
  await render(<BarraAlumno {...props()} />);
  expect(screen.getByRole('tab', { name: 'Mis cursos' }).props.accessibilityState.selected).toBe(true);
  await fireEvent.press(screen.getByRole('tab', { name: 'Cuenta' }));
  expect(navegar).toHaveBeenCalledWith('cuenta');
});
it('respeta un evento cancelado y no vuelve a abrir la pestaña seleccionada', async () => {
  emitir.mockReturnValue({ defaultPrevented: true });
  await render(<BarraAlumno {...props()} />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Cuenta' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Mis cursos' }));
  expect(navegar).not.toHaveBeenCalled();
});
