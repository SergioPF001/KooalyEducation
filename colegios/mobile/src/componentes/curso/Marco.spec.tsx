import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { MarcoPieza } from './Marco';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), back: jest.fn(), canGoBack: () => true } }));
jest.mock('@/api/config', () => ({
  API_URL: 'http://localhost:3000/api/v1',
  ORIGEN_API: 'http://localhost:3000',
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/datos/alumno/ContextoCurso', () => ({ useContextoCurso: jest.fn() }));
jest.mock('@/datos/alumno', () => ({ useCursosInicio: () => ({ cursos: [] }) }));
jest.mock('@/componentes/portal/Pagina', () => ({
  Pagina: ({
    cabecera,
    children,
    pie,
  }: {
    cabecera: import('react').ReactNode;
    children: import('react').ReactNode;
    pie: import('react').ReactNode;
  }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <View>
        {cabecera}
        {children}
        {pie}
      </View>
    );
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useContextoCurso).mockReturnValue({
    asignacionId: 'curso-1',
    error: null,
    noExiste: false,
    cargando: false,
    curso: {
      id: 'curso-1',
      titulo: 'Matemática',
      progreso: 25,
      plan: [
        {
          tipo: 'modulo',
          modulo: {
            id: 'b1',
            numero: 1,
            titulo: 'Bimestre 1',
            lecciones: [{ id: 'l1', titulo: 'Clase', estado: 'actual', unidad: 'Bimestre 1' }],
          },
        },
        { tipo: 'entrega', entrega: { id: 't1', titulo: 'Tarea' }, unidadId: 'b1' },
        { tipo: 'evaluacion', evaluacion: { id: 'e1', titulo: 'Evaluación' }, unidadId: 'b1' },
      ],
    },
  } as ReturnType<typeof useContextoCurso>);
});

it('muestra el progreso arriba y deshabilita Atrás en el primer material', async () => {
  await render(
    <MarcoPieza pieza={{ tipo: 'leccion', id: 'l1' }}>
      <Text>Material</Text>
    </MarcoPieza>,
  );
  expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(25);
  expect(screen.getByRole('button', { name: 'Atrás' }).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: '/alumno/curso/[asignacionId]/tarea/[actividadId]',
    params: { asignacionId: 'curso-1', actividadId: 't1' },
  });
});
it('recorre lección, tarea y evaluación sin apilar lectores', async () => {
  await render(
    <MarcoPieza pieza={{ tipo: 'tarea', id: 't1' }}>
      <Text>Tarea</Text>
    </MarcoPieza>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Atrás' }));
  expect(router.replace).toHaveBeenLastCalledWith({
    pathname: '/alumno/curso/[asignacionId]/leccion/[leccionId]',
    params: { asignacionId: 'curso-1', leccionId: 'l1' },
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(router.replace).toHaveBeenLastCalledWith({
    pathname: '/alumno/curso/[asignacionId]/evaluacion/[actividadId]',
    params: { asignacionId: 'curso-1', actividadId: 'e1' },
  });
});
it('deshabilita Siguiente al terminar el recorrido', async () => {
  await render(
    <MarcoPieza pieza={{ tipo: 'evaluacion', id: 'e1' }}>
      <Text>Evaluación</Text>
    </MarcoPieza>,
  );
  expect(screen.getByRole('button', { name: 'Siguiente' }).props.accessibilityState.disabled).toBe(true);
});
