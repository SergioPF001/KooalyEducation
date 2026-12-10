import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useHilo } from '@/datos/mensajeria';
import { PantallaChat } from './PantallaChat';

jest.mock('expo-router', () => ({
  router: { canGoBack: () => true, back: jest.fn() },
  useLocalSearchParams: () => ({ chatId: 'chat' }),
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/datos/comun', () => ({ useCuenta: () => ({ nombreCompleto: 'Ana García', avatar: null }) }));
jest.mock('@/datos/mensajeria', () => ({ useHilo: jest.fn() }));
jest.mock('@/api/archivos', () => ({ fuenteArchivo: () => null }));
jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { KeyboardChatScrollView: ScrollView, KeyboardStickyView: View };
});
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children, cabecera, migas }: { children: import('react').ReactNode; cabecera: import('react').ReactNode; migas: { actual: string } }) => {
    const { View, Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{cabecera ?? <Text>{migas.actual}</Text>}{children}</View>;
  },
}));
jest.mock('@/componentes/portal/Hoja', () => ({ Hoja: () => null }));
jest.mock('./Redactor', () => ({ Redactor: () => null }));
jest.mock('./Burbuja', () => ({
  Burbuja: ({ mensaje }: { mensaje: { cuerpo: string } }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text>{mensaje.cuerpo}</Text>;
  },
}));

it('busca mensajes conservando el nombre y permite regresar desde la única cabecera del alumno', async () => {
  jest.mocked(useHilo).mockReturnValue({
    chat: { titulo: 'Lucía Ramírez Vega' }, otro: null,
    mensajes: [{ id: '1', autorId: 'docente', cuerpo: 'Nos vemos en la reunión' }, { id: '2', autorId: 'docente', cuerpo: 'La tarea está lista' }],
    nombreDe: () => 'Lucía Ramírez Vega', avatarDe: () => null, cargando: false, error: null,
  } as unknown as ReturnType<typeof useHilo>);
  await render(<PantallaChat portal="alumno" />);
  expect(screen.queryByText('Mensajería')).toBeNull();
  expect(screen.getAllByRole('header', { name: 'Lucía Ramírez Vega' })).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Buscar mensajes' }));
  await fireEvent.changeText(screen.getByLabelText('Buscar mensajes del chat'), 'reunión');
  expect(screen.getByText('Nos vemos en la reunión')).toBeTruthy();
  expect(screen.queryByText('La tarea está lista')).toBeNull();
  expect(screen.getByRole('header', { name: 'Lucía Ramírez Vega' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar la búsqueda' }));
  expect(screen.getByText('La tarea está lista')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(router.back).toHaveBeenCalled();
});
