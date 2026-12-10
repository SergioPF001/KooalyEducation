import { act, render } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { renovarSesion } from '@/api/cliente';
import { useSesion } from '@/sesion/ProveedorSesion';
import { ProveedorTiempoReal } from './ProveedorTiempoReal';

type Oyente = (...args: unknown[]) => void;
const mockOyentes = new Map<string, Oyente[]>();
const mockSocket = {
  connected: true,
  on: jest.fn((evento: string, oyente: Oyente) => {
    mockOyentes.set(evento, [...(mockOyentes.get(evento) ?? []), oyente]);
  }),
  once: jest.fn((evento: string, oyente: Oyente) => {
    mockOyentes.set(evento, [...(mockOyentes.get(evento) ?? []), oyente]);
  }),
  connect: jest.fn(),
  disconnect: jest.fn(),
  removeAllListeners: jest.fn(),
};
const emitir = (evento: string, ...args: unknown[]) => {
  for (const oyente of mockOyentes.get(evento) ?? []) oyente(...args);
};

jest.mock('socket.io-client', () => ({ io: () => mockSocket }));
jest.mock('@/api/config', () => ({ ORIGEN_API: 'http://localhost:3000' }));
jest.mock('@/api/tokens', () => ({ tokenAcceso: () => 'token' }));
jest.mock('@/api/cliente', () => ({ renovarSesion: jest.fn() }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));

const revalidar = jest.fn();
let alCambiarEstado: ((estado: AppStateStatus) => void) | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  mockOyentes.clear();
  revalidar.mockResolvedValue(undefined);
  jest.mocked(renovarSesion).mockResolvedValue(true);
  jest.mocked(useSesion).mockReturnValue({
    usuario: { id: 'u-lucia' },
    salir: jest.fn(),
    revalidar,
  } as unknown as ReturnType<typeof useSesion>);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, oyente) => {
    alCambiarEstado = oyente as (estado: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

it('la primera conexión no relee la cuenta; cada reconexión sí, por si se perdió un cambio de permisos', async () => {
  await render(<ProveedorTiempoReal>{null}</ProveedorTiempoReal>);
  await act(async () => emitir('connect'));
  expect(revalidar).not.toHaveBeenCalled();
  await act(async () => emitir('connect'));
  expect(revalidar).toHaveBeenCalledTimes(1);
});

it('al volver del segundo plano relee la cuenta', async () => {
  await render(<ProveedorTiempoReal>{null}</ProveedorTiempoReal>);
  await act(async () => alCambiarEstado?.('background'));
  expect(revalidar).not.toHaveBeenCalled();
  await act(async () => alCambiarEstado?.('active'));
  expect(revalidar).toHaveBeenCalledTimes(1);
});

it('el aviso del servidor al cambiar los módulos renueva la sesión al momento', async () => {
  await render(<ProveedorTiempoReal>{null}</ProveedorTiempoReal>);
  await act(async () => emitir('sesion:renovar'));
  expect(renovarSesion).toHaveBeenCalledTimes(1);
});
