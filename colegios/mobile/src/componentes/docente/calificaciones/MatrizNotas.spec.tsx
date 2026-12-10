import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { MatrizNotas } from './MatrizNotas';

jest.mock('@/api/config', () => ({ API_URL: 'http://localhost:3000/api/v1', ORIGEN_API: 'http://localhost:3000' }));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/componentes/portal/Hoja', () => ({
  Hoja: ({ visible, children }: { visible: boolean; children: import('react').ReactNode }) =>
    visible ? children : null,
}));

function preparar(): ComponentProps<typeof MatrizNotas> {
  return {
    datos: {
      competencias: [
        {
          id: 'k1',
          label: 'Resuelve problemas',
          criterios: [
            { id: 'c1', label: 'Argumentación' },
            { id: 'c2', label: 'Interpretación' },
          ],
        },
      ],
      filas: [
        {
          alumnoId: 'a1',
          nombre: 'Ana García',
          codigo: 'A001',
          avatarUrl: null,
          notas: { c1: 0, c2: null },
          notasTareas: { t1: 18 },
          promedioOficial: null,
          logroOficial: null,
        },
        {
          alumnoId: 'a2',
          nombre: 'Beatriz López',
          codigo: 'A002',
          avatarUrl: null,
          notas: { c1: null, c2: null },
          notasTareas: {},
          promedioOficial: null,
          logroOficial: null,
        },
      ],
      pendientes: { a1: { c2: 13 } },
      tareas: { incluidas: false, actividades: [{ id: 't1', titulo: 'Práctica' }] },
    },
    bimestreCerrado: false,
    cambiandoTareas: false,
    ocupado: false,
    alEscribir: jest.fn(),
    alAccionesCompetencia: jest.fn(),
    alAccionesCriterio: jest.fn(),
    alAgregarCompetencia: jest.fn(),
    alAgregarCriterio: jest.fn(),
    alCambiarTareas: jest.fn(),
  };
}

it('conserva los ceros registrados como solo lectura y edita el borrador del alumno correcto', async () => {
  const props = preparar();
  await render(<MatrizNotas {...props} />);
  expect(screen.getByLabelText('Argumentación de Ana García: 0. Nota registrada')).toBeTruthy();
  expect(screen.getByDisplayValue('13')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Interpretación de Ana García'), '16');
  expect(props.alEscribir).toHaveBeenCalledWith('a1', 'c2', '16');
  await fireEvent.press(screen.getByRole('button', { name: 'Estudiante siguiente' }));
  await fireEvent.changeText(screen.getByLabelText('Interpretación de Beatriz López'), '15');
  expect(props.alEscribir).toHaveBeenLastCalledWith('a2', 'c2', '15');
});

it('permite buscar por código y conserva los accesos a añadir criterios y competencias', async () => {
  const props = preparar();
  await render(<MatrizNotas {...props} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Elegir estudiante' }));
  await fireEvent.changeText(screen.getByLabelText('Buscar por nombre o código'), 'A002');
  expect(screen.queryByRole('button', { name: 'Ana García, A001' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Beatriz López, A002' }));
  expect(screen.getByLabelText('Argumentación de Beatriz López')).toBeTruthy();
  await fireEvent.press(screen.getByText('Añadir criterio'));
  expect(props.alAgregarCriterio).toHaveBeenCalledWith('k1');
  await fireEvent.press(screen.getByText('Añadir competencia'));
  expect(props.alAgregarCompetencia).toHaveBeenCalledTimes(1);
});

it('impide cambiar la inclusión de tareas cuando el periodo está cerrado', async () => {
  const props = preparar();
  await render(<MatrizNotas {...props} bimestreCerrado />);
  await fireEvent.press(screen.getByRole('switch'));
  expect(props.alCambiarTareas).not.toHaveBeenCalled();
});
