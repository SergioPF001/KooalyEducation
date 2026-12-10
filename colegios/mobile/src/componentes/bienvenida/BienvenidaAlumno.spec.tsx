import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { EstadoBienvenidaAlumno } from '@contrato';
import { useConsulta } from '@/consultas/useConsulta';
import BienvenidaAlumno from './BienvenidaAlumno';

jest.mock('@/consultas/useConsulta', () => ({ useConsulta: jest.fn() }));
jest.mock('@/sesion/ProveedorSesion', () => ({ useSesion: () => ({ usuario: { id: 'alumno', nombres: 'Ana' } }) }));
jest.mock('@/api/endpoints', () => ({ api: { miBienvenida: jest.fn(), guardarMiBienvenida: jest.fn() } }));
jest.mock('@/componentes/nexa/OrbeNexa', () => ({ OrbeNexa: () => null }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-svg', () => ({ SvgXml: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View }));
jest.mock('lucide-react-native', () => ({ ArrowLeft: () => null, ArrowRight: () => null, BookOpen: () => null, Compass: () => null, Lightbulb: () => null, Play: () => null, Users: () => null }));

const inicial: EstadoBienvenidaAlumno = {
  completada: false, completadoEn: null, paso: 0, respuestas: {},
  preguntas: [{ clave: 'nivel', titulo: '¿Cuál es tu nivel?', descripcion: 'Aplicaciones educativas', tipo: 'nivel', opciones: [{ valor: 'basico', etiqueta: 'Básico' }, { valor: 'avanzado', etiqueta: 'Avanzado' }] }],
};
function consulta(datos: EstadoBienvenidaAlumno) {
  jest.mocked(useConsulta).mockReturnValue({ datos, cargando: false, refrescando: false, error: null, recargar: jest.fn() });
}

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => { await jest.runOnlyPendingTimersAsync(); });
  jest.useRealTimers();
});

describe('bienvenida móvil', () => {
  it('abre el portal directamente si la cuenta ya terminó en web o móvil', async () => {
    consulta({ ...inicial, completada: true, preguntas: [] });
    await render(<BienvenidaAlumno><Text>Mis cursos</Text></BienvenidaAlumno>);
    expect(screen.getByText('Mis cursos')).toBeTruthy();
    expect(screen.queryByText('Empecemos')).toBeNull();
  });
  it('muestra a Nexa y la bienvenida a una cuenta pendiente', async () => {
    consulta(inicial);
    await render(<BienvenidaAlumno><Text>Mis cursos</Text></BienvenidaAlumno>);
    expect(screen.getByText('¡Hola, Ana!')).toBeTruthy();
    expect(screen.getByText('Empecemos')).toBeTruthy();
    expect(screen.queryByText('Mis cursos')).toBeNull();
  });
  it('retoma el paso y la selección guardados desde el otro dispositivo', async () => {
    consulta({ ...inicial, paso: 1, respuestas: { nivel: 'avanzado' } });
    await render(<BienvenidaAlumno><Text>Mis cursos</Text></BienvenidaAlumno>);
    expect(screen.getByText('¿Cuál es tu nivel?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Avanzado' }).props.accessibilityState.selected).toBe(true);
    expect(screen.queryByText('Empecemos')).toBeNull();
  });
});
