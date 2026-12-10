import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useActividades } from '@/datos/alumno';
import type { Actividad } from '@/datos/alumno/actividades';
import { ActividadesSemanales } from './ActividadesSemanales';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: jest.requireActual<typeof import('react-native')>('react-native').View },
  Easing: { inOut: () => undefined, cubic: undefined },
  FadeIn: { duration: () => undefined },
  LinearTransition: { duration: () => ({ easing: () => undefined }) },
}));
jest.mock('@/api/config', () => ({ API_URL: 'http://localhost:3000/api/v1', ORIGEN_API: 'http://localhost:3000' }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/datos/alumno', () => ({ useActividades: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children, cabecera }: { children: import('react').ReactNode; cabecera: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{cabecera}{children}</View>;
  },
}));

it('la ventana conserva las actividades vigentes y permite abrir su tarea o ver todas', async () => {
  const tarea = (titulo: string, estado: Actividad['estado'], dias: number): Actividad => ({
    id: titulo, titulo, estado, vence: new Date(Date.now() + dias * 86_400_000).toISOString(),
    tipo: 'Tarea calificada', curso: 'Matemática', asignacionId: 'curso', ruta: '/alumno/tareas',
  });
  jest.mocked(useActividades).mockReturnValue({
    actividades: [tarea('Pendiente actual', 'Pendiente', 2), tarea('Ya entregada', 'Entregado', -1), tarea('Vencida antigua', 'Sin entregar', -8)],
    datos: null, cargando: false, refrescando: false, error: null, recargar: jest.fn(),
  });
  await render(<ActividadesSemanales />);
  expect(screen.getAllByText('Actividades semanales')).toHaveLength(1);
  expect(screen.getByText('Pendiente actual')).toBeTruthy();
  expect(screen.queryByText('Ya entregada')).toBeNull();
  expect(screen.queryByText('Vencida antigua')).toBeNull();
  await fireEvent.press(screen.getByText('Pendiente actual'));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/tareas');
  await fireEvent.press(screen.getByRole('link', { name: 'Ver todas las actividades' }));
  expect(router.push).toHaveBeenLastCalledWith('/alumno/tareas');
});
