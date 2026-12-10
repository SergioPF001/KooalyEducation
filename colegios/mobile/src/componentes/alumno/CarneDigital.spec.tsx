import { render, screen } from '@testing-library/react-native';
import { useSesion } from '@/sesion/ProveedorSesion';
import { CarneDigital } from './CarneDigital';

jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));
jest.mock('@/api/archivos', () => ({ fuenteArchivo: (uri: string) => ({ uri }) }));
jest.mock('expo-router', () => ({ router: { canGoBack: () => false, replace: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children, cabecera }: { children: import('react').ReactNode; cabecera: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{cabecera}{children}</View>;
  },
}));

function sesion(alumnoId: string | null) {
  jest.mocked(useSesion).mockReturnValue({
    actor: { alumnoId }, usuario: { nombres: 'Ana', apellidos: 'García', avatarUrl: null },
  } as ReturnType<typeof useSesion>);
}

it('muestra la identidad de la sesión, un QR legible y la advertencia', async () => {
  sesion('019a0000-0000-7000-8000-000000000001');
  await render(<CarneDigital />);
  expect(screen.getByText('Ana García')).toBeTruthy();
  expect(screen.getByRole('image', { name: 'Código QR personal de asistencia del alumno' })).toBeTruthy();
  expect(screen.getByText(/infracción grave/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Volver' })).toBeTruthy();
});

it('sin alumno en sesión no muestra una credencial inventada', async () => {
  sesion(null);
  await render(<CarneDigital />);
  expect(screen.queryByRole('image', { name: 'Código QR personal de asistencia del alumno' })).toBeNull();
  expect(screen.getByText('No se pudo generar tu carné')).toBeTruthy();
});
