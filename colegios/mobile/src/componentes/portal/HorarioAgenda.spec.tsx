import { act, renderHook } from '@testing-library/react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { Bloque } from '@/datos/alumno/horario';
import { armarAgenda, DIAS_POR_TRAMO, useCargaProgresiva } from './HorarioAgenda';

/* El paquete entero son miles de íconos y tarda medio minuto en cargar. */
jest.mock('lucide-react-native', () => ({}));

const clase = (id: string, dia: number, inicio = 480): Bloque => ({
  id,
  titulo: id,
  dia,
  inicio,
  fin: inicio + 45,
  tipo: 'clase',
});
const recreo: Bloque = { id: 'recreo', titulo: 'Recreo', dia: null, inicio: 600, fin: 615, tipo: 'receso' };

/* Lunes, miércoles y viernes; el recreo, de lunes a viernes. */
const BLOQUES = [clase('Matemática', 0), clase('Historia', 2), clase('Arte', 4, 660), clase('Ciencias', 4), recreo];
const fecha = (texto: string) => new Date(`${texto}T09:30:00`);
const textoDe = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('armarAgenda', () => {
  it('muestra el día elegido aunque no tenga clases y después solo los días con clase', () => {
    /* Martes 8 de diciembre de 2026: sin clases. */
    const { dias } = armarAgenda(BLOQUES, fecha('2026-12-08'), fecha('2026-12-31'), 7);
    expect(dias.map((d) => textoDe(d.fecha))).toEqual(['2026-12-08', '2026-12-09', '2026-12-11', '2026-12-14']);
    expect(dias[0]?.clases).toEqual([]);
    expect(dias[0]?.bloques).toEqual([]);
  });

  it('ordena las clases del día con sus pausas', () => {
    const { dias } = armarAgenda(BLOQUES, fecha('2026-12-11'), fecha('2026-12-31'), 1);
    expect(dias[0]?.bloques.map((b) => b.id)).toEqual(['Ciencias', 'recreo', 'Arte']);
  });

  it('se detiene en el último día del año y lo dice', () => {
    const { dias, completa } = armarAgenda(BLOQUES, fecha('2026-12-08'), fecha('2026-12-20'), 400);
    expect(textoDe(dias.at(-1)!.fecha)).toBe('2026-12-18');
    expect(completa).toBe(true);
  });

  it('recorre solo los días pedidos y avisa que faltan más', () => {
    const corta = armarAgenda(BLOQUES, fecha('2026-03-02'), fecha('2026-12-20'), DIAS_POR_TRAMO);
    expect(corta.completa).toBe(false);
    expect(corta.dias).toHaveLength(6);

    const doble = armarAgenda(BLOQUES, fecha('2026-03-02'), fecha('2026-12-20'), DIAS_POR_TRAMO * 2);
    expect(doble.dias).toHaveLength(12);
    expect(doble.dias.slice(0, 6)).toEqual(corta.dias);
  });

  it('con el día elegido después del final del año, muestra solo ese día', () => {
    const { dias, completa } = armarAgenda(BLOQUES, fecha('2027-01-04'), fecha('2026-12-20'), DIAS_POR_TRAMO);
    expect(dias.map((d) => textoDe(d.fecha))).toEqual(['2027-01-04']);
    expect(completa).toBe(true);
  });
});

const desplazamiento = (y: number, alto: number, visible = 800) =>
  ({
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 390, height: alto },
      layoutMeasurement: { width: 390, height: visible },
    },
  }) as NativeSyntheticEvent<NativeScrollEvent>;

describe('useCargaProgresiva', () => {
  it('agrega un tramo al acercarse al final, y uno solo hasta que el contenido crece', async () => {
    const { result } = await renderHook(() => useCargaProgresiva(false));
    expect(result.current.tramos).toBe(1);

    /* Lejos del final: nada. */
    await act(async () => result.current.props.onScroll(desplazamiento(0, 5000)));
    expect(result.current.tramos).toBe(1);

    /* Cerca del final: un tramo más, y no otro mientras no crezca. */
    await act(async () => result.current.props.onScroll(desplazamiento(3600, 5000)));
    await act(async () => result.current.props.onScroll(desplazamiento(3700, 5000)));
    expect(result.current.tramos).toBe(2);

    /* Creció y sigue cerca: otro tramo. */
    await act(async () => result.current.props.onScroll(desplazamiento(9000, 9500)));
    expect(result.current.tramos).toBe(3);
  });

  it('si lo dibujado no llena la pantalla, pide más sin esperar a desplazarse', async () => {
    const { result } = await renderHook(() => useCargaProgresiva(false));
    await act(async () => result.current.props.onContentSizeChange(390, 300));
    expect(result.current.tramos).toBe(2);
  });

  it('mientras la agenda carga no pide tramos: el esqueleto es corto', async () => {
    const { result, rerender } = await renderHook(({ cargando }: { cargando: boolean }) => useCargaProgresiva(cargando), {
      initialProps: { cargando: true },
    });
    await act(async () => result.current.props.onContentSizeChange(390, 300));
    expect(result.current.tramos).toBe(1);

    /* Llegó el horario y llena la pantalla de sobra: tampoco hace falta. */
    await rerender({ cargando: false });
    await act(async () => result.current.props.onContentSizeChange(390, 5000));
    expect(result.current.tramos).toBe(1);
  });

  it('vuelve al primer tramo al reiniciar', async () => {
    const { result } = await renderHook(() => useCargaProgresiva(false));
    await act(async () => result.current.props.onScroll(desplazamiento(3600, 5000)));
    expect(result.current.tramos).toBe(2);
    await act(async () => result.current.reiniciar());
    expect(result.current.tramos).toBe(1);
    /* Tras reiniciar, el mismo alto vuelve a pedir. */
    await act(async () => result.current.props.onScroll(desplazamiento(3600, 5000)));
    expect(result.current.tramos).toBe(2);
  });
});
