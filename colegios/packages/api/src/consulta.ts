import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorApi } from "./errores";
import { reportarFallo } from "./fallos";
import {
  EVENTO_SINCRONIZACION,
  type AvisoSincronizacion,
  type TemaSincronizacion,
} from "./tiempo-real";

export interface Consulta<T> {
  datos: T | null;
  /**
   * No hay nada que enseñar todavía: primera carga, o cambio de claves —otro
   * periodo, otro curso— que deja lo que hay en pantalla sin validez.
   *
   * Es la condición del esqueleto de pantalla completa. Una recarga en
   * segundo plano *no* la enciende: para eso está `refrescando`.
   */
  cargando: boolean;
  /**
   * Se está volviendo a pedir el dato mientras la versión anterior sigue en
   * pantalla, casi siempre porque otro portal cambió algo.
   *
   * Separarlo de `cargando` es lo que quita el parpadeo: antes una nota
   * guardada en portal-profesores ponía `cargando` en true en todas las
   * consultas abiertas del alumno, y cada pantalla se vaciaba y se volvía a
   * pintar entera por un cambio de un solo número.
   */
  refrescando: boolean;
  error: ErrorApi | null;
  recargar: () => void;
}

export interface OpcionesConsulta {
  /**
   * De qué cambios se entera esta consulta.
   *
   * Sin esto, toda consulta abierta vuelve a pedir su dato ante *cualquier*
   * aviso del colegio —se mantiene así por compatibilidad—. Declarando los
   * temas, una nota nueva ya no hace recargar al horario ni a los pagos, y el
   * esqueleto de recarga queda donde de verdad cambió algo.
   */
  temas?: readonly TemaSincronizacion[];
}

/**
 * Lectura de la API con sus tres estados.
 *
 * Hecho a mano y no con una librería de datos porque lo que hace falta aquí es
 * poco: pedir, cancelar al desmontar y poder recargar. El grueso de la caché
 * ya está en el servidor —Redis, con versiones por entidad—, así que duplicarla
 * en el navegador añadiría una segunda fuente de verdad desincronizada.
 *
 * `claves` es el array de dependencias: cambia y se vuelve a pedir.
 */
export function useConsulta<T>(
  cargar: (senal: AbortSignal) => Promise<T>,
  claves: readonly unknown[],
  opciones?: OpcionesConsulta,
): Consulta<T> {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargandoEstado, setCargando] = useState(true);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [intento, setIntento] = useState(0);

  /* La función de carga cambia de identidad en cada render y no debe disparar
     la petición: quien manda son las claves. */
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  /*
   * De qué claves son los datos que hay ahora mismo.
   *
   * Sin esto queda un render mentiroso entre medio: al cambiar una clave, el
   * efecto que pone `cargando` en true corre *después* de pintar, así que hay
   * un paso en que la pantalla ve `cargando: false` con los datos de la
   * consulta anterior —o con ninguno—. Quien encadena consultas lo lee como
   * «ya terminó y no hay nada», y actúa: una ficha redirigía al listado por
   * creer que el aula no existía.
   *
   * Comparando las claves durante el render, `cargando` dice la verdad desde
   * el primer momento en que dejan de coincidir.
   */
  const firma = JSON.stringify(claves);
  const firmaDeLosDatos = useRef<string | null>(null);

  /*
   * Los dos estados de espera, que no son el mismo.
   *
   * `hayContenido` es la pregunta que los separa: ¿lo que está pintado ahora
   * mismo sirve para estas claves? Si sirve, la petición en curso es una
   * puesta al día y la pantalla no tiene por qué vaciarse; si no sirve
   * —primera carga, o se cambió de periodo—, lo que hay es mentira y toca el
   * esqueleto.
   */
  const firmaCoincide = firmaDeLosDatos.current === firma;
  const hayContenido = firmaCoincide && datos !== null;
  const enVuelo = cargandoEstado || !firmaCoincide;
  const cargando = enVuelo && !hayContenido;
  const refrescando = enVuelo && hayContenido;

  useEffect(() => {
    const control = new AbortController();
    let vigente = true;

    setCargando(true);
    setError(null);

    cargarRef
      .current(control.signal)
      .then((resultado) => {
        if (!vigente) return;
        setDatos(resultado);
        firmaDeLosDatos.current = firma;
        setCargando(false);
      })
      .catch((problema: unknown) => {
        /* Abortar es lo que hace este mismo efecto al limpiarse; pintar un
           error entonces mostraría un aviso rojo por navegar. */
        if (!vigente || control.signal.aborted) return;
        setError(comoErrorApi(problema, "consulta"));
        /* La firma se marca igual al fallar: si no, `cargando` se quedaría en
           true para siempre y la pantalla nunca llegaría a enseñar el error. */
        firmaDeLosDatos.current = firma;
        setCargando(false);
      });

    return () => {
      vigente = false;
      control.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, intento]);

  /* Los temas se leen de un ref para que pasarlos como literal —`temas:
     ['calificacion']`, que es un array nuevo en cada render— no resuscriba el
     oyente en cada pintada. */
  const temas = opciones?.temas;
  const temasRef = useRef(temas);
  temasRef.current = temas;

  /* El socket no transporta copias de horarios, aulas o notas. Solo avisa a
     quienes pueden ver el cambio; cada consulta activa vuelve a pedir su dato
     desde la API, que conserva una única fuente de verdad en PostgreSQL. */
  useEffect(() => {
    const sincronizar = (evento: Event) => {
      const interesan = temasRef.current;
      if (interesan) {
        const aviso = (evento as CustomEvent<AvisoSincronizacion>).detail;
        /* Un aviso sin temas viene de una versión anterior del proveedor:
           ante la duda se recarga, que es lo que se hacía siempre. */
        const llegados = aviso?.temas;
        if (llegados && !llegados.some((t) => interesan.includes(t))) return;
      }
      setIntento((n) => n + 1);
    };

    window.addEventListener(EVENTO_SINCRONIZACION, sincronizar);
    return () => window.removeEventListener(EVENTO_SINCRONIZACION, sincronizar);
  }, []);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);

  return { datos, cargando, refrescando, error, recargar };
}

/**
 * Lo que llega a la pantalla cuando una lectura o escritura falla.
 *
 * El cliente ya convierte en `ErrorApi` todo lo que viene de la red. Lo que
 * llega aquí sin serlo es un fallo del propio código —un `TypeError` al
 * transformar la respuesta—: la pantalla sigue con el aviso de siempre, pero
 * el fallo se reporta en lugar de perderse disfrazado de «sin conexión».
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
 * Escritura contra la API.
 *
 * Separada de `useConsulta` porque una escritura no se dispara sola al montar
 * ni se cancela al desmontar: si el usuario pulsó «guardar» y se va de la
 * página, la petición tiene que llegar igual.
 */
export function useAccion<A extends unknown[], R>(
  hacer: (...args: A) => Promise<R>,
): Accion<A, R> {
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const hacerRef = useRef(hacer);
  hacerRef.current = hacer;

  const ejecutar = useCallback(async (...args: A): Promise<R | undefined> => {
    setEnCurso(true);
    setError(null);
    try {
      return await hacerRef.current(...args);
    } catch (problema: unknown) {
      const error = comoErrorApi(problema, "acción");
      if (montado.current) setError(error);
      return undefined;
    } finally {
      if (montado.current) setEnCurso(false);
    }
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  return { ejecutar, enCurso, error, limpiarError };
}
