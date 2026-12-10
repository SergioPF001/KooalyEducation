import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useSesion } from '@/sesion/ProveedorSesion';
import { AccesoEscanerAsistencia } from './AccesoEscanerAsistencia';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

it.each([
  { docenteId: 'docente', roles: ['docente'] },
  { docenteId: 'docente', roles: ['docente', 'admin_aulas', 'admin_pagos'] },
  { docenteId: null, roles: ['admin_asistencia'] },
])('oculta el acceso sin una cuenta docente y delegación de asistencia: %j', async actor => {
  jest.mocked(useSesion).mockReturnValue({ actor } as ReturnType<typeof useSesion>);
  await render(<AccesoEscanerAsistencia />);
  expect(screen.queryByRole('button', { name: 'Escanear asistencia' })).toBeNull();
});

it('abre el lector desde el acceso de Mi horario cuando dirección delegó Asistencia', async () => {
  jest.mocked(useSesion).mockReturnValue({ actor: { docenteId: 'docente', roles: ['docente', 'admin_asistencia'] } } as ReturnType<typeof useSesion>);
  await render(<AccesoEscanerAsistencia />);
  await fireEvent.press(screen.getByRole('button', { name: 'Escanear asistencia' }));
  expect(router.push).toHaveBeenCalledWith('/docente/escanear-asistencia');
});
