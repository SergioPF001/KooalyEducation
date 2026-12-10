import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { PantallaForo } from './PantallaForo';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/tiempo-real/ProveedorTiempoReal', () => ({ useSala: jest.fn() }));
jest.mock('@/componentes/portal/Hoja', () => ({ Hoja: () => null }));
jest.mock('@/api/config', () => ({ API_URL: 'http://localhost:3000/api/v1', ORIGEN_API: 'http://localhost:3000' }));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ cabecera, children }: { cabecera?: import('react').ReactNode; children: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <View>
        {cabecera}
        {children}
      </View>
    );
  },
}));
jest.mock('@/datos/alumno/foro', () => ({
  useMiAulaForo: () => ({ aulas: [{ aulaId: 'aula-1', nombre: '5.° B' }], cargando: false, error: null, recargar: jest.fn() }),
  useForo: () => ({ posts: [], cargando: false, error: null, recargar: jest.fn() }),
  useAccionesForo: () => ({ votar: jest.fn(), publicar: jest.fn(), fijar: jest.fn(), eliminarPost: jest.fn() }),
  useCategoriasForo: () => ({ materias: [], tipos: [], idsDe: () => [], estiloDe: () => ({}) }),
  normasComunidad: [],
  coloresCategoria: () => ({ fondo: 'transparent', texto: '#000' }),
  escaparMarkdown: (t: string) => t,
  textoPlano: (t: string) => t,
}));

it('el alumno ve el foro con la cabecera de su portal y vuelve con «atrás»', async () => {
  await render(<PantallaForo portal="alumno" />);
  expect(screen.getByRole('header', { name: 'Foro del aula' })).toBeTruthy();
  expect(screen.getByText('Foro de 5.° B')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(router.back).toHaveBeenCalled();
});

it('el docente conserva el marco de su portal', async () => {
  await render(<PantallaForo portal="docente" />);
  expect(screen.queryByRole('header', { name: 'Foro del aula' })).toBeNull();
  expect(screen.getByText('Foro de 5.° B')).toBeTruthy();
});
