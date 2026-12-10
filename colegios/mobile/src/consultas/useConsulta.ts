import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ErrorApi } from '@/api/errores';
import { reportarFallo } from '@/fallos';
import { alSincronizar, type TemaSincronizacion } from '@/tiempo-real/sincronizacion';

/**
 * Lectura de la API con sus estados: el mismo contrato que `useConsulta` de
 * los portales web (`packages/api/src/consulta.ts`), para que una pantalla se
 * traslade sin reescribir su lógica de datos.
 *
 * Sin caché en el teléfono a propósito: la caché está en el servidor (Redis),
 * y una segunda copia aquí sería otra fuente de verdad que desincronizar.
 */
export interface Consulta<T> {
  datos: T | null;
  /** Nada que enseñar todavía: va el esqueleto. */
  cargando: boolean;
  /** Se vuelve a pedir con la versión anterior en pantalla: sin parpadeo. */
  refrescando: boolean;
  error: ErrorApi | null;
  recargar: () => void;
}

export interface OpcionesConsulta {
  /** De qué cambios del canal en vivo se entera. Sin temas, de todos. */
  temas?: readonly TemaSincronizacion[];
}

/** Lo último que respondió la API, con la petición a la que responde. */
interface Resultado<T> {
  /** Claves de la consulta: otro curso, otro periodo. */
  firma: string;
  /** Claves más número de recarga: identifica la petición exacta. */
  pedido: string;
  datos: T | null;
  error: ErrorApi | null;
}

export function useConsulta<T>(
  cargar: (senal: AbortSignal) => Promise<T>,
  claves: readonly unknown[],
  opciones?: OpcionesConsulta,
): Consulta<T> {
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);

  const firma = JSON.stringify(claves);
  const pedido = `${firma}#${intento}`;

  /* Todo se deriva de comparar lo pedido con lo respondido: al cambiar de
     curso, lo que se ve deja de valer desde el primer render, sin un render
     intermedio que diga «ya terminó» con los datos del curso anterior. */
  const pidiendo = resultado?.pedido !== pedido;
  const datosVigentes = resultado?.firma === firma ? resultado.datos : null;
  const hayContenido = datosVigentes !== null;

  /* La función de carga cambia en cada render y no debe disparar la petición:
     mandan las claves. */
  const pedirDatos = useEffectEvent(cargar);

  useEffect(() => {
    const control = new AbortController();
    let vigente = true;

    pedirDatos(control.signal)
      .then((datos) => {
        if (vigente) setResultado({ firma, pedido, datos, error: null });
      })
      .catch((problema: unknown) => {
        if (!vigente || control.signal.aborted) return;
        const error = comoErrorApi(problema, 'consulta');
        /* Un error en una recarga no borra lo que ya se veía. */
        setResultado((previo) => ({
          firma,
          pedido,
          datos: previo?.firma === firma ? previo.datos : null,
          error,
        }));
      });

    return () => {
      vigente = false;
      control.abort();
    };
  }, [firma, pedido]);

  /* El socket no trae datos: solo avisa de qué tema cambió, y cada consulta
     abierta decide si le interesa y vuelve a pedir a la API. */
  const alAvisar = useEffectEvent((llegados: readonly TemaSincronizacion[] | null) => {
    const interesan = opciones?.temas;
    if (llegados && interesan && !llegados.some((t) => interesan.includes(t))) return;
    setIntento((n) => n + 1);
  });

  useEffect(() => alSincronizar((llegados) => alAvisar(llegados)), []);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);

  return {
    datos: datosVigentes,
    cargando: pidiendo && !hayContenido,
    refrescando: pidiendo && hayContenido,
    error: pidiendo ? null : (resultado?.error ?? null),
    recargar,
  };
}

/**
 * Lo que llega a la pantalla cuando una lectura o escritura falla.
 *
 * El cliente ya convierte en `ErrorApi` lo que viene de la red; lo que llega
 * sin serlo es un fallo del propio código. La pantalla sigue con el aviso de
 * siempre, pero el fallo se reporta en lugar de perderse como «sin conexión».
 */
function comoErrorApi(problema: unknown, donde: string): ErrorApi {
  if (problema instanceof ErrorApi) return problema;
  reportarFallo(problema, `${donde} con un error que no es de la API`);
  return ErrorApi.sinConexion();
}

export interface Accion<A extends unknown[], R> {
  ejecutar: (...args: A) => Promise<R | undefined>;
  enCurso: boolean;
  error: ErrorApi | null;
  limpiarError: () => void;
}

/**
 * Escritura contra la API. No se cancela al salir de la pantalla: si alguien
 * pulsó «entregar» y cambió de pestaña, la entrega tiene que llegar igual.
 */
export function useAccion<A extends unknown[], R>(
  hacer: (...args: A) => Promise<R>,
): Accion<A, R> {
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const montado = useRef(true);
  const hacerRef = useRef(hacer);

  /* `ejecutar` es estable y se llama desde un toque: lee la versión vigente
     de `hacer`, que se actualiza antes de que el toque pueda ocurrir. */
  useLayoutEffect(() => {
    hacerRef.current = hacer;
  });

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const ejecutar = useCallback(async (...args: A): Promise<R | undefined> => {
    setEnCurso(true);
    setError(null);
    try {
      return await hacerRef.current(...args);
    } catch (problema: unknown) {
      const error = comoErrorApi(problema, 'acción');
      if (montado.current) setError(error);
      return undefined;
    } finally {
      if (montado.current) setEnCurso(false);
    }
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  return { ejecutar, enCurso, error, limpiarError };
}
