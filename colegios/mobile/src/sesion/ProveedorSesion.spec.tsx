import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import * as auth from '@/api/auth';
import type { Actor } from '@/api/auth';
import { refrescar, type UsuarioSesion } from '@/api/cliente';
import { AccesoEscanerAsistencia } from '@/componentes/docente/AccesoEscanerAsistencia';
import { ProveedorSesion, useSesion } from './ProveedorSesion';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/api/auth', () => ({ yo: jest.fn(), cerrarSesion: jest.fn() }));
jest.mock('@/api/cliente', () => ({ refrescar: jest.fn(), alCambiarSesion: () => () => {} }));

const usuario: UsuarioSesion = {
  id: 'u-lucia',
  email: 'lucia@colegio.pe',
  nombres: 'Lucía',
  apellidos: 'Ramírez',
  avatarUrl: null,
  roles: ['docente', 'admin_asistencia'],
  debeCambiarContrasena: false,
  superAdmin: false,
};
const conAsistencia: Actor = {
  usuarioId: 'u-lucia',
  roles: ['docente', 'admin_asistencia'],
  permisos: ['asistencia:registrar'],
  alumnoId: null,
  docenteId: 'd-lucia',
  apoderadoId: null,
};
const sinAsistencia: Actor = { ...conAsistencia, roles: ['docente'], permisos: [] };

function Revalidar() {
  const { revalidar } = useSesion();
  return (
    <Pressable accessibilityRole="button" onPress={() => void revalidar()}>
      <Text>Revalidar</Text>
    </Pressable>
  );
}

async function abrirSesion() {
  await render(
    <ProveedorSesion>
      <AccesoEscanerAsistencia />
      <Revalidar />
    </ProveedorSesion>,
  );
  expect(await screen.findByRole('button', { name: 'Escanear asistencia' })).toBeTruthy();
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(refrescar).mockResolvedValue(usuario);
  jest.mocked(auth.yo).mockResolvedValue(conAsistencia);
});

it('al quitarle Asistencia, revalidar esconde el escáner de Mi horario sin cerrar la sesión', async () => {
  await abrirSesion();
  jest.mocked(auth.yo).mockResolvedValue(sinAsistencia);
  await fireEvent.press(screen.getByRole('button', { name: 'Revalidar' }));
  await act(async () => {});
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
  expect(auth.cerrarSesion).not.toHaveBeenCalled();
});

it('al devolverle Asistencia, el escáner vuelve a aparecer', async () => {
  jest.mocked(refrescar).mockResolvedValue({ ...usuario, roles: ['docente'] });
  jest.mocked(auth.yo).mockResolvedValue(sinAsistencia);
  await render(
    <ProveedorSesion>
      <AccesoEscanerAsistencia />
      <Revalidar />
    </ProveedorSesion>,
  );
  await screen.findByRole('button', { name: 'Revalidar' });
  await act(async () => {});
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
  jest.mocked(auth.yo).mockResolvedValue(conAsistencia);
  await fireEvent.press(screen.getByRole('button', { name: 'Revalidar' }));
  expect(await screen.findByRole('button', { name: 'Escanear asistencia' })).toBeTruthy();
});

it('sin red conserva lo que ya mostraba', async () => {
  await abrirSesion();
  jest.mocked(auth.yo).mockRejectedValue(new Error('sin red'));
  await fireEvent.press(screen.getByRole('button', { name: 'Revalidar' }));
  await act(async () => {});
  expect(screen.getByRole('button', { name: 'Escanear asistencia' })).toBeTruthy();
  expect(auth.cerrarSesion).not.toHaveBeenCalled();
});

it('si la cuenta ya no tiene portal en la app, cierra la sesión', async () => {
  await abrirSesion();
  jest.mocked(auth.yo).mockResolvedValue({ ...conAsistencia, roles: ['admin'], docenteId: null });
  await fireEvent.press(screen.getByRole('button', { name: 'Revalidar' }));
  await act(async () => {});
  expect(auth.cerrarSesion).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
});
