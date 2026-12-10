import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ErrorApi } from '@/api/errores';
import { alReportarFallo } from '@/fallos';
import { avisarSincronizacion } from '@/tiempo-real/sincronizacion';
import { useAccion, useConsulta } from './useConsulta';

function diferida<T>() {
  let resolver!: (v: T) => void;
  let rechazar!: (e: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

let reportados: unknown[];
let soltar: () => void;

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  reportados = [];
  soltar = alReportarFallo((e) => reportados.push(e));
});

afterEach(() => {
  soltar();
  jest.restoreAllMocks();
});

describe('useConsulta', () => {
  it('arranca cargando y termina con los datos', async () => {
    const { result } = await renderHook(() => useConsulta(async () => ['Matemática'], []));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current).toMatchObject({ datos: ['Matemática'], error: null, refrescando: false });
  });

  it('un ErrorApi llega tal cual y apaga el esqueleto', async () => {
    const error = new ErrorApi({ codigo: 'SIN_PERMISO', mensaje: 'No', peticionId: null }, 403);
    const { result } = await renderHook(() => useConsulta(() => Promise.reject(error), []));

    await waitFor(() => expect(result.current.error).toBe(error));
    expect(result.current.cargando).toBe(false);
    expect(reportados).toEqual([]);
  });

  it('un error de programación se reporta en vez de esconderse como «sin conexión»', async () => {
    const bug = new TypeError("Cannot read property 'map' of undefined");
    const { result } = await renderHook(() =>
      useConsulta(async () => {
        throw bug;
      }, []),
    );

    await waitFor(() => expect(result.current.error?.codigo).toBe('SIN_CONEXION'));
    expect(reportados).toEqual([bug]);
  });

  it('un error en una recarga no borra lo que ya se veía', async () => {
    let n = 0;
    const { result } = await renderHook(() =>
      useConsulta(async () => {
        if (++n === 1) return 'notas';
        throw ErrorApi.sinConexion();
      }, []),
    );
    await waitFor(() => expect(result.current.datos).toBe('notas'));

    await act(async () => result.current.recargar());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.datos).toBe('notas');
  });

  it('al desmontarse aborta la petición', async () => {
    let senal: AbortSignal | undefined;
    const { unmount } = await renderHook(() =>
      useConsulta((s) => {
        senal = s;
        return new Promise(() => {});
      }, []),
    );

    await unmount();

    expect(senal?.aborted).toBe(true);
  });

  it('una respuesta vieja no pisa a la nueva al cambiar rápido de curso', async () => {
    const lenta = diferida<string>();
    const { result, rerender } = await renderHook(
      ({ curso }: { curso: string }) =>
        useConsulta(() => (curso === 'mate' ? lenta.promesa : Promise.resolve('arte')), [curso]),
      { initialProps: { curso: 'mate' } },
    );

    await rerender({ curso: 'arte' });
    await waitFor(() => expect(result.current.datos).toBe('arte'));
    await act(async () => lenta.resolver('mate'));

    expect(result.current.datos).toBe('arte');
  });

  it('solo recarga ante los avisos en vivo de sus temas; null (volvió del segundo plano) recarga todo', async () => {
    const cargar = jest.fn(async () => 'ok');
    await renderHook(() => useConsulta(cargar, [], { temas: ['calificacion'] }));
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(1));

    await act(async () => avisarSincronizacion(['tesoreria']));
    expect(cargar).toHaveBeenCalledTimes(1);

    await act(async () => avisarSincronizacion(['calificacion']));
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(2));

    await act(async () => avisarSincronizacion(null));
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(3));
  });
});

describe('useAccion', () => {
  it('un fallo no lanza: devuelve undefined y deja el error a la vista', async () => {
    const error = new ErrorApi({ codigo: 'CONFLICTO', mensaje: 'Ya entregaste', peticionId: null }, 409);
    const { result } = await renderHook(() => useAccion(() => Promise.reject(error)));

    let devuelto: unknown = 'sin tocar';
    await act(async () => {
      devuelto = await result.current.ejecutar();
    });

    expect(devuelto).toBeUndefined();
    expect(result.current).toMatchObject({ enCurso: false, error });
  });

  it('si la pantalla ya no está, no toca su estado pero igual reporta el bug', async () => {
    const pendiente = diferida<never>();
    const { result, unmount } = await renderHook(() => useAccion(() => pendiente.promesa));

    let devuelto!: Promise<unknown>;
    await act(async () => {
      devuelto = result.current.ejecutar();
    });
    await unmount();
    const bug = new RangeError('Invalid time value');
    pendiente.rechazar(bug);

    await expect(devuelto).resolves.toBeUndefined();
    expect(reportados).toEqual([bug]);
  });
});
