import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useClase } from '@/datos/docente/ContextoClase';
import { TemarioDocente } from './Temario';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: jest.requireActual<typeof import('react-native')>('react-native').View },
  Easing: { inOut: () => undefined, cubic: undefined },
  FadeIn: { duration: () => undefined },
  LinearTransition: { duration: () => ({ easing: () => undefined }) },
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('@/api/config', () => ({ API_URL: 'http://localhost:3000/api/v1', ORIGEN_API: 'http://localhost:3000' }));
jest.mock('@/datos/docente/ContextoClase', () => ({ useClase: jest.fn() }));
jest.mock('@/datos/periodos', () => ({ useRotuloPeriodo: () => ({ singular: 'Bimestre' }) }));
jest.mock('./material/piezas', () => ({
  BotonPunteado: ({ rotulo, alPulsar }: { rotulo: string; alPulsar: () => void }) => {
    const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <Pressable accessibilityRole="button" onPress={alPulsar}>
        <Text>{rotulo}</Text>
      </Pressable>
    );
  },
}));

const renombrarUnidad = jest.fn().mockResolvedValue(undefined);
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useClase).mockReturnValue({
    asignacionId: 'curso-1',
    plan: [
      {
        id: 'b1',
        numero: 1,
        titulo: 'Funciones',
        contenidos: [
          { id: 'c1', titulo: 'Clase de funciones', publicado: true },
          { id: 'c2', titulo: 'Material en preparación', publicado: false },
        ],
        actividades: [
          {
            id: 't1',
            titulo: 'Práctica',
            tipo: 'calificada',
            publicado: true,
            entregados: 3,
            total: 20,
            hasta: '10 nov.',
          },
          {
            id: 'e1',
            titulo: 'Examen',
            tipo: 'evaluacion',
            publicado: false,
            entregados: 0,
            total: 20,
            hasta: '12 nov.',
          },
        ],
        anuncios: [],
      },
    ],
    material: { cargando: false, renombrarUnidad },
  } as unknown as ReturnType<typeof useClase>);
});

it('conserva las rutas docentes de las clases y de añadir material', async () => {
  await render(<TemarioDocente filtro="Contenido" />);
  expect(screen.getByLabelText('1 de 2 materiales publicados')).toBeTruthy();
  await fireEvent.press(screen.getByRole('link', { name: 'Clase de funciones, publicado' }));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/docente/clase/[asignacionId]/contenido/[contenidoId]',
    params: { asignacionId: 'curso-1', contenidoId: 'c1' },
  });
  await fireEvent.press(screen.getByText('Añadir material'));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/docente/clase/[asignacionId]/editar',
    params: { asignacionId: 'curso-1', modo: 'nuevo', bimestreId: 'b1', tipoNuevo: 'Clase' },
  });
});

it('la tarjeta compartida muestra entregas y abre la actividad del docente', async () => {
  await render(<TemarioDocente filtro="Tareas" />);
  expect(screen.getByText('3/20')).toBeTruthy();
  expect(screen.queryByText('Examen')).toBeNull();
  await fireEvent.press(screen.getByText('Práctica'));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/docente/clase/[asignacionId]/actividad/[actividadId]',
    params: { asignacionId: 'curso-1', actividadId: 't1' },
  });
});

it('mantiene la edición del título del bimestre', async () => {
  await render(<TemarioDocente filtro="Contenido" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Editar el título del Bimestre 1' }));
  const campo = screen.getByLabelText('Título del Bimestre 1');
  await fireEvent.changeText(campo, 'Funciones y gráficas');
  await fireEvent(campo, 'submitEditing');
  expect(renombrarUnidad).toHaveBeenCalledWith('b1', 'Funciones y gráficas');
});
