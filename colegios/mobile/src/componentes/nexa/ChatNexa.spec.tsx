import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Animated, BackHandler, Platform } from 'react-native';
import { router } from 'expo-router';
import type { MensajeNexa, RespuestaNexa } from '@contrato';
import { api } from '@/api/endpoints';
import { ChatNexa } from './ChatNexa';

jest.mock('expo-router', () => ({
  router: { canGoBack: jest.fn(() => true), back: jest.fn(), replace: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 48, bottom: 24 }) }));
jest.mock('@/datos/comun', () => ({ useCuenta: () => ({ nombre: 'Ana' }) }));
jest.mock('@/api/endpoints', () => ({ api: { conversacionesNexa: jest.fn(), mensajesNexa: jest.fn(), preguntarANexa: jest.fn() } }));
jest.mock('@/tiempo-real/sincronizacion', () => ({ alSincronizar: () => () => {} }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('./TextoOruga', () => ({
  TextoOruga: ({ texto }: { texto: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text>{texto}</Text>;
  },
}));
jest.mock('@/componentes/foro/Piezas', () => ({
  CuerpoForo: ({ texto }: { texto: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text>{texto}</Text>;
  },
}));
jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { KeyboardChatScrollView: ScrollView, KeyboardStickyView: View };
});
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children, cabecera }: { children: import('react').ReactNode; cabecera: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{cabecera}{children}</View>;
  },
}));

const conversacion = { id: 'chat-1', creadaEn: '2026-12-07T12:00:00Z', actualizadaEn: '2026-12-07T12:01:00Z', archivada: false, vistaPrevia: 'Repasar la unidad de álgebra' };
const mensaje = (id: string, rol: MensajeNexa['rol'], contenido: string): MensajeNexa => ({ id, rol, contenido, creadoEn: conversacion.creadaEn, pensamientoMs: null, secciones: [] });
const respuesta = (pregunta: string): RespuestaNexa => ({ conversacion, mensajes: [mensaje('p1', 'usuario', pregunta), mensaje('r1', 'asistente', 'Podemos repasar paso a paso.')] });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(router.canGoBack).mockReturnValue(true);
  jest.mocked(api.conversacionesNexa).mockResolvedValue([conversacion]);
  jest.mocked(api.mensajesNexa).mockResolvedValue([mensaje('p0', 'usuario', 'Mi pregunta anterior'), mensaje('r0', 'asistente', 'Mi respuesta anterior')]);
  jest.mocked(api.preguntarANexa).mockImplementation(async datos => respuesta(datos.texto));
  jest.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: callback => callback?.({ finished: true }), stop: jest.fn(), reset: jest.fn(),
  }));
});
afterEach(() => jest.restoreAllMocks());

it.each([
  ['alumno', '¿Qué cursos estoy haciendo?'],
  ['docente', '¿Qué actividades tengo por calificar?'],
  ['apoderado', '¿Cómo va mi hijo en sus cursos?'],
] as const)('envía una sugerencia del portal %s y muestra la respuesta en el chat', async (portal, pregunta) => {
  await render(<ChatNexa portal={portal} />);
  expect(screen.getByRole('header', { name: 'Nexa' })).toBeTruthy();
  expect(screen.getByText(/Hola Ana, soy/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Historial de conversaciones' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cerrar Nexa' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: pregunta }));
  await waitFor(() => expect(screen.getByText('Podemos repasar paso a paso.')).toBeTruthy());
  expect(api.preguntarANexa).toHaveBeenCalledWith({ portal, texto: pregunta, conversacionNexaId: undefined }, expect.any(AbortSignal));
  expect(screen.queryByRole('button', { name: pregunta })).toBeNull();
});

it('abre el historial real, recupera el chat elegido y continúa la misma conversación', async () => {
  await render(<ChatNexa portal="alumno" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await waitFor(() => expect(screen.getByRole('button', { name: conversacion.vistaPrevia })).toBeTruthy());
  expect(api.conversacionesNexa).toHaveBeenCalledWith('alumno', 'activas', expect.any(AbortSignal));
  expect(screen.getByRole('button', { name: 'Nuevo chat' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: conversacion.vistaPrevia }));
  await waitFor(() => expect(screen.getByText('Mi respuesta anterior')).toBeTruthy());
  expect(api.mensajesNexa).toHaveBeenCalledWith('chat-1', expect.any(AbortSignal));
  expect(screen.queryByText('Recientes')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Tu pregunta para Nexa'), 'Explícame un poco más');
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar pregunta' }));
  await waitFor(() => expect(api.preguntarANexa).toHaveBeenCalledWith({ portal: 'alumno', texto: 'Explícame un poco más', conversacionNexaId: 'chat-1' }, expect.any(AbortSignal)));
});

it('conserva el borrador al cerrar el panel y muestra solo conversaciones recientes', async () => {
  await render(<ChatNexa portal="docente" />);
  await fireEvent.changeText(screen.getByLabelText('Tu pregunta para Nexa'), 'Preparar mi próxima clase');
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await waitFor(() => expect(api.conversacionesNexa).toHaveBeenCalledWith('docente', 'activas', expect.any(AbortSignal)));
  expect(screen.getByText('Recientes')).toBeTruthy();
  expect(screen.queryByText('Archivadas')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar historial' }));
  expect(screen.getByLabelText('Tu pregunta para Nexa').props.value).toBe('Preparar mi próxima clase');
});

it('cierra el historial con Atrás de Android antes de salir del chat y permite volver a abrirlo', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  let alVolver!: Parameters<typeof BackHandler.addEventListener>[1];
  const quitar = jest.fn();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, callback) => {
    alVolver = callback;
    return { remove: quitar };
  });
  await render(<ChatNexa portal="alumno" />);
  await fireEvent.changeText(screen.getByLabelText('Tu pregunta para Nexa'), 'Mi borrador');
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  expect(screen.queryByLabelText('Tu pregunta para Nexa')).toBeNull();
  let manejado: ReturnType<typeof alVolver>;
  await act(() => { manejado = alVolver({} as Parameters<typeof alVolver>[0]); });
  expect(manejado!).toBe(true);
  expect(router.back).not.toHaveBeenCalled();
  expect(quitar).toHaveBeenCalled();
  expect(screen.getByLabelText('Tu pregunta para Nexa').props.value).toBe('Mi borrador');
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  expect(screen.getByRole('button', { name: 'Nuevo chat' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar historial' }));
  expect(screen.getByLabelText('Tu pregunta para Nexa').props.value).toBe('Mi borrador');
});

it('permite reintentar si no se pueden recuperar los mensajes de una conversación', async () => {
  jest.mocked(api.mensajesNexa).mockRejectedValueOnce(new Error('Sin conexión'));
  await render(<ChatNexa portal="alumno" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await waitFor(() => expect(screen.getByRole('button', { name: conversacion.vistaPrevia })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: conversacion.vistaPrevia }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Volver a cargar conversación' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Volver a cargar conversación' }));
  await waitFor(() => expect(screen.getByText('Mi respuesta anterior')).toBeTruthy());
  expect(api.mensajesNexa).toHaveBeenCalledTimes(2);
});

it('descarta la carga de un chat anterior cuando se inicia uno nuevo desde el historial', async () => {
  let completar!: (valor: MensajeNexa[]) => void;
  jest.mocked(api.mensajesNexa).mockReturnValueOnce(new Promise(resolve => { completar = resolve; }));
  await render(<ChatNexa portal="alumno" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await waitFor(() => expect(screen.getByRole('button', { name: conversacion.vistaPrevia })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: conversacion.vistaPrevia }));
  const senal = jest.mocked(api.mensajesNexa).mock.calls[0]![1]!;
  expect(screen.getByRole('button', { name: 'Enviar pregunta' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Nuevo chat' }));
  expect(senal.aborted).toBe(true);
  await act(() => completar([mensaje('anterior', 'asistente', 'Respuesta de otro chat')]));
  expect(screen.queryByText('Respuesta de otro chat')).toBeNull();
  expect(screen.getByRole('button', { name: 'Ayúdame a retomar' })).toBeTruthy();
});

it('inicia un chat vacío y descarta una respuesta pendiente de la conversación anterior', async () => {
  let completar!: (valor: RespuestaNexa) => void;
  jest.mocked(api.preguntarANexa).mockReturnValue(new Promise(resolve => { completar = resolve; }));
  await render(<ChatNexa portal="alumno" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ayúdame a retomar' }));
  const senal = jest.mocked(api.preguntarANexa).mock.calls[0]![1]!;
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de conversaciones' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Nuevo chat' }));
  expect(senal.aborted).toBe(true);
  await act(() => completar(respuesta('Ayúdame a retomar')));
  expect(screen.queryByText('Podemos repasar paso a paso.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Detener respuesta' })).toBeNull();
  expect(screen.getByLabelText('Tu pregunta para Nexa').props.value).toBe('');
  expect(screen.getByRole('button', { name: '¿Qué debería estudiar hoy?' })).toBeTruthy();
});

it('cierra Nexa hacia la pantalla anterior o al inicio del portal si se abrió por enlace', async () => {
  await render(<ChatNexa portal="apoderado" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar Nexa' }));
  expect(router.back).toHaveBeenCalledTimes(1);
  jest.mocked(router.canGoBack).mockReturnValue(false);
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar Nexa' }));
  expect(router.replace).toHaveBeenCalledWith('/apoderado');
});
