import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { alReportarFallo } from '@/fallos';
import { FalloRaiz, PantallaFallo } from './PantallaFallo';

jest.mock('expo-router', () => ({ router: { canGoBack: jest.fn(() => false), back: jest.fn() } }));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(async () => {}) }));
/* El paquete entero son miles de íconos y tarda medio minuto en cargar. */
jest.mock('lucide-react-native', () => ({ TriangleAlert: () => null }));

let reportados: [unknown, string][];
let soltar: () => void;

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  reportados = [];
  soltar = alReportarFallo((e, contexto) => reportados.push([e, contexto]));
  jest.mocked(router.canGoBack).mockReturnValue(false);
});

afterEach(() => {
  soltar();
  jest.clearAllMocks();
});

const error = new TypeError("Cannot read property 'map' of undefined");

describe('PantallaFallo', () => {
  it('explica el fallo, lo reporta y deja volver a intentar', async () => {
    const retry = jest.fn(async () => {});
    await render(<PantallaFallo error={error} retry={retry} />);

    expect(screen.getByText('Algo salió mal')).toBeTruthy();
    expect(reportados).toEqual([[error, 'pantalla rota']]);

    await fireEvent.press(screen.getByText('Volver a intentar'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('ofrece «Volver» solo si hay a dónde volver', async () => {
    await render(<PantallaFallo error={error} retry={jest.fn(async () => {})} />);
    expect(screen.queryByText('Volver')).toBeNull();
  });

  it('con historial, «Volver» sale de la pantalla rota', async () => {
    jest.mocked(router.canGoBack).mockReturnValue(true);
    await render(<PantallaFallo error={error} retry={jest.fn(async () => {})} />);

    await fireEvent.press(screen.getByText('Volver'));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

describe('FalloRaiz', () => {
  it('retira la bienvenida del sistema: si no, la app se queda congelada en el logo', async () => {
    await render(<FalloRaiz error={error} retry={jest.fn(async () => {})} />);

    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(reportados).toEqual([[error, 'raíz rota']]);
    expect(screen.queryByText('Volver')).toBeNull();
  });
});
