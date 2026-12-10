import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useChats } from '@/datos/mensajeria';
import type { ChatResumen } from '@contrato';
import { PantallaMensajes } from './PantallaMensajes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/api/archivos', () => ({ fuenteArchivo: () => null }));
jest.mock('@/componentes/foro/Piezas', () => ({ EtiquetaDocente: () => null }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: () => ({ usuario: { id: 'yo' } }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({
    cabecera,
    children,
  }: {
    cabecera: import('react').ReactNode;
    children: import('react').ReactNode;
  }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <View>
        {cabecera}
        {children}
      </View>
    );
  },
}));
jest.mock('@/datos/mensajeria', () => ({
  useChats: jest.fn(),
  adelanto: (chat: ChatResumen) => chat.ultimoMensaje ?? 'Todavía no hay mensajes',
  horaCorta: () => '10:45',
}));
jest.mock('@/datos/docente', () => ({ useMiAulaForo: () => ({ aulas: [] }) }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useChats).mockReturnValue({
    chats: [
      {
        id: 'grupo',
        tipo: 'grupo',
        titulo: 'Quinto B',
        ultimoMensaje: 'Recuerda la tarea',
        ultimoMensajeEn: null,
        ultimoAutorId: 'yo',
        ultimoAdjunto: null,
        sinLeer: 1,
        silenciada: false,
        bloqueada: false,
        participantes: [],
      },
      {
        id: 'docente',
        tipo: 'directa',
        titulo: 'Lucía Ramírez',
        ultimoMensaje: '',
        ultimoMensajeEn: null,
        ultimoAutorId: 'lucia',
        ultimoAdjunto: { tipo: 'imagen', cantidad: 1 },
        sinLeer: 0,
        silenciada: false,
        bloqueada: false,
        participantes: [
          { usuarioId: 'lucia', nombre: 'Lucía Ramírez', avatarUrl: null },
          { usuarioId: 'yo', nombre: 'Sergio Piñas', avatarUrl: null },
        ],
      },
    ],
    contactos: [],
    cargando: false,
    refrescando: false,
    error: null,
    recargar: jest.fn(),
    escribirA: jest.fn(),
  });
});

it('filtra grupos sin perder el acceso a las conversaciones', async () => {
  await render(<PantallaMensajes portal="alumno" />);
  expect(screen.getAllByRole('header', { name: 'Mis Chats' })).toHaveLength(1);
  expect(screen.queryByText('Mensajería')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Grupos' }));
  expect(screen.queryByRole('button', { name: 'Lucía Ramírez' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Quinto B, sin leer' }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/alumno/chat/[chatId]',
    params: { chatId: 'grupo' },
  });
});
it('abre la búsqueda desde arriba y restaura la lista al cerrarla', async () => {
  await render(<PantallaMensajes portal="alumno" />);
  expect(screen.queryByLabelText('Buscar por nombre o correo…')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Buscar chats' }));
  await fireEvent.changeText(screen.getByLabelText('Buscar por nombre o correo…'), 'Lucía');
  expect(screen.getByRole('button', { name: 'Lucía Ramírez' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Quinto B, sin leer' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar búsqueda' }));
  expect(screen.getByRole('button', { name: 'Quinto B, sin leer' })).toBeTruthy();
});
it('lleva al foro del aula desde el botón junto a la búsqueda', async () => {
  await render(<PantallaMensajes portal="alumno" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Foro del aula' }));
  expect(router.push).toHaveBeenCalledWith('/alumno/foro');
});
it('antepone «Tú:» a lo propio y muestra el adjunto como píldora con el nombre de quien lo envió', async () => {
  await render(<PantallaMensajes portal="alumno" />);
  expect(screen.getByText('Tú:')).toBeTruthy();
  expect(screen.getByText('Recuerda la tarea')).toBeTruthy();
  expect(screen.getByText('Lucía:')).toBeTruthy();
  expect(screen.getByText('Imagen adjunta')).toBeTruthy();
});

it.each(['docente', 'apoderado'] as const)('abre las conversaciones en el portal %s y no ofrece el foro del alumno', async (portal) => {
  await render(<PantallaMensajes portal={portal} />);
  expect(screen.queryByRole('button', { name: 'Foro del aula' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Lucía Ramírez' }));
  expect(router.push).toHaveBeenCalledWith({ pathname: `/${portal}/chat/[chatId]`, params: { chatId: 'docente' } });
});
