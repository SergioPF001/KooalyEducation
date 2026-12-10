import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useCameraPermissions } from 'expo-camera';
import { api } from '@/api/endpoints';
import { useSesion } from '@/sesion/ProveedorSesion';
import EscanerAsistencia from './EscanerAsistencia';

jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ api: { horarioAsistencia: jest.fn(), registrarAsistenciaQr: jest.fn() } }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('expo-camera', () => ({
  useCameraPermissions: jest.fn(),
  CameraView: (props: object) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View testID="camara" {...props} />;
  },
}));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({ children }: { children: import('react').ReactNode }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View>{children}</View>;
  },
}));

const pedirCamara = jest.fn();
const horario = { zonaHoraria: 'America/Lima', horaEntrada: '08:00:00', horaSalida: '15:00:00' };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSesion).mockReturnValue({ actor: { docenteId: 'docente', roles: ['docente', 'admin_asistencia'] } } as ReturnType<typeof useSesion>);
  jest.mocked(useCameraPermissions).mockReturnValue([{ granted: true, canAskAgain: true }, pedirCamara] as unknown as ReturnType<typeof useCameraPermissions>);
  jest.mocked(api.horarioAsistencia).mockResolvedValue(horario);
});

it('sin delegación no consulta el horario, solicita permiso ni monta una cámara', async () => {
  jest.mocked(useSesion).mockReturnValue({ actor: { docenteId: 'docente', roles: ['docente'] } } as ReturnType<typeof useSesion>);
  await render(<EscanerAsistencia />);
  expect(screen.queryByTestId('camara')).toBeNull();
  expect(api.horarioAsistencia).not.toHaveBeenCalled();
  expect(pedirCamara).not.toHaveBeenCalled();
});

it('solicita acceso a cámara únicamente al pulsar el botón', async () => {
  jest.mocked(useCameraPermissions).mockReturnValue([{ granted: false, canAskAgain: true }, pedirCamara] as unknown as ReturnType<typeof useCameraPermissions>);
  await render(<EscanerAsistencia />);
  expect(await screen.findByRole('button', { name: 'Permitir cámara' })).toBeTruthy();
  expect(pedirCamara).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Permitir cámara' }));
  expect(pedirCamara).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('camara')).toBeNull();
});

it('no inicia el escaneo si administración todavía no definió las horas', async () => {
  jest.mocked(api.horarioAsistencia).mockResolvedValue({ ...horario, horaEntrada: null, horaSalida: null });
  await render(<EscanerAsistencia />);
  expect(await screen.findByText(/Administración debe definir/)).toBeTruthy();
  expect(screen.queryByTestId('camara')).toBeNull();
});

it('envía el movimiento seleccionado una sola vez y muestra la hora exacta del servidor', async () => {
  let terminar!: (valor: Awaited<ReturnType<typeof api.registrarAsistenciaQr>>) => void;
  jest.mocked(api.registrarAsistenciaQr).mockReturnValue(new Promise(resolve => { terminar = resolve; }));
  await render(<EscanerAsistencia />);
  const camara = await screen.findByTestId('camara');
  await fireEvent.press(screen.getByRole('radio', { name: 'Salida' }));
  await fireEvent(camara, 'barcodeScanned', { data: 'kooaly:asistencia:v1:alumno' });
  await fireEvent(camara, 'barcodeScanned', { data: 'kooaly:asistencia:v1:alumno' });
  expect(api.registrarAsistenciaQr).toHaveBeenCalledTimes(1);
  expect(api.registrarAsistenciaQr).toHaveBeenCalledWith('kooaly:asistencia:v1:alumno', 'salida');
  await act(async () => terminar({ alumnoId: 'alumno', alumno: 'Ana García', aula: 'Cuarto B', fecha: '2026-11-05', horaEntrada: '07:59:21', horaSalida: '15:02:47', movimiento: 'salida', estado: 'asistio', yaRegistrado: false }));
  expect(await screen.findByText('Salida registrada · 15:02:47')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Escanear otro alumno' }));
  expect(screen.getByRole('radio', { name: 'Salida', checked: true })).toBeTruthy();
});
