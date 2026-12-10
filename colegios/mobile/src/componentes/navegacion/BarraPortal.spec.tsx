import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import { BarraPortal } from './BarraPortal';

type KeyboardEventListener = Parameters<typeof Keyboard.addListener>[1];

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: () => ({ portal: 'alumno' }) }));

const navigateToTab = jest.fn();
const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
const props = {
  state: { index: 0, routes: [
    { key: 'inicio', name: 'index' }, { key: 'chat', name: 'mensajes' },
    { key: 'horario', name: 'horario' }, { key: 'cuenta', name: 'cuenta' },
  ] },
  descriptors: Object.fromEntries(['Inicio', 'Chat', 'Horario', 'Cuenta'].map((title, index) => [
    ['inicio', 'chat', 'horario', 'cuenta'][index], { options: { title } },
  ])),
  insets: { top: 0, bottom: 24, left: 0, right: 0 },
  navigateToTab, emitter,
} as unknown as Parameters<typeof BarraPortal>[0];

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());

it('añade Nexa sin cambiar los cuatro destinos ni la navegación inferior', async () => {
  await render(<BarraPortal {...props} />);
  expect(screen.getByRole('button', { name: 'Pregúntale a Nexa' })).toBeTruthy();
  expect(screen.getAllByRole('tab').map(tab => tab.props.accessibilityLabel)).toEqual(['Inicio', 'Chat', 'Horario', 'Cuenta']);
  await fireEvent.press(screen.getByRole('tab', { name: 'Chat' }));
  expect(navigateToTab).toHaveBeenCalledWith('chat');
});

it.each([2, 3])('oculta Nexa en la pestaña %i y la recupera al volver a Inicio o Chat', async index => {
  const vista = await render(<BarraPortal {...props} state={{ ...props.state, index }} />);
  expect(screen.queryByRole('button', { name: 'Pregúntale a Nexa' })).toBeNull();
  expect(screen.getAllByRole('tab')).toHaveLength(4);

  await vista.rerender(<BarraPortal {...props} state={{ ...props.state, index: index - 2 }} />);
  expect(screen.getByRole('button', { name: 'Pregúntale a Nexa' })).toBeTruthy();
  expect(screen.getAllByRole('tab')).toHaveLength(4);
});

it('oculta las barras con el teclado y las recupera al cerrarlo, liberando los oyentes al salir', async () => {
  const eventos: Record<string, KeyboardEventListener> = {};
  const quitar = jest.fn();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((nombre, callback) => {
    eventos[nombre] = callback;
    return { remove: quitar };
  });
  const vista = await render(<BarraPortal {...props} />);
  await act(() => eventos.keyboardDidShow!({} as Parameters<KeyboardEventListener>[0]));
  expect(screen.queryByRole('button', { name: 'Pregúntale a Nexa' })).toBeNull();
  expect(screen.queryByRole('tab', { name: 'Chat' })).toBeNull();
  await act(() => eventos.keyboardDidHide!({} as Parameters<KeyboardEventListener>[0]));
  expect(screen.getByRole('button', { name: 'Pregúntale a Nexa' })).toBeTruthy();
  await vista.unmount();
  expect(quitar).toHaveBeenCalledTimes(2);
});
