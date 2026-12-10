import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { BASE, cerrarSesion, renovarSesion } from "./cliente";
import { useSesion } from "./sesion";
import type { Mensaje } from "./tipos";

/**
 * Lo que llega por el canal en vivo cuando cambia un material, una actividad
 * o un anuncio. Solo dice *qué* cambió, no el dato entero: quien escucha ya
 * sabe cómo volver a pedirlo (es el mismo `recargar()` que usan las acciones
 * manuales), así que duplicar el objeto completo por el socket sería una
 * segunda fuente de verdad que mantener sincronizada con la primera.
 */
export interface CambioMaterial {
  tipo: string;
  asignacionId: string;
  leccionId?: string;
  unidadId?: string;
  actividadId?: string;
  anuncioId?: string;
  actorId: string | null;
}

/**
 * Aviso liviano de que cambió información académica visible para esta sesión.
 * El dato sigue viviendo en la API: este evento únicamente invalida las
 * consultas activas del portal para que vuelvan a pedir la versión vigente.
 */
export interface CambioSincronizacion {
  tipo: string;
  actorId: string | null;
}

/**
 * De qué habla un cambio.
 *
 * Es el prefijo del tipo de evento del backend —`calificacion.entrega_calificada`
 * es del tema `calificacion`—, y no una lista inventada acá: así un evento
 * nuevo del servidor cae solo en su tema sin tocar este archivo.
 *
 * Sirve para que una consulta diga de qué se entera. Sin esto, cualquier
 * cambio del colegio —un pago, un mensaje, una matrícula— hacía que *todas*
 * las consultas abiertas volvieran a pedir su dato, y la pantalla entera
 * parpadeaba por algo que no se estaba mirando.
 */
export type TemaSincronizacion =
  | "matricula"
  | "personas"
  | "programacion"
  | "curriculo"
  | "actividades"
  | "entregas"
  | "calificacion"
  | "asistencia"
  | "contenido"
  | "tesoreria"
  | "mensajeria"
  | "comunidad"
  /** El nombre, el logo o la libreta del colegio. */
  | "institucion"
  /** Una reseña a un docente, o la encuesta que se abrió o cerró. */
  | "resenas";

/** El tema de un tipo de evento: lo que va antes del primer punto. */
export function temaDe(tipo: string): TemaSincronizacion {
  return tipo.split(".")[0] as TemaSincronizacion;
}

/**
 * Lo que viaja en el evento del navegador: la ráfaga entera, no el último
 * cambio.
 *
 * Agrupar por tiempo y quedarse solo con el último —como se hacía antes—
 * funcionaba mientras nadie miraba el tipo. Ahora que cada consulta filtra
 * por tema, tirar los cambios del medio dejaría paneles sin enterarse: al
 * calificar una entrega llegan juntos `entregas.recibida` y
 * `calificacion.consolidado_recalculado`, y son temas distintos.
 */
export interface AvisoSincronizacion {
  /** Los tipos que entraron en la ráfaga, sin repetir. */
  tipos: string[];
  /** Sus temas, sin repetir. */
  temas: TemaSincronizacion[];
  /** Quién provocó el último cambio de la ráfaga. */
  actorId: string | null;
}

/** Evento del navegador compartido por las consultas activas de un portal. */
export const EVENTO_SINCRONIZACION = "kooaly:sincronizacion";

/** Agrupa una ráfaga de cambios administrativos en una sola recarga por vista. */
const VENTANA_SINCRONIZACION_MS = 250;

const ContextoTiempoReal = createContext<Socket | null>(null);

/** La API vive bajo `/api/v1`; el socket, en su propio namespace del mismo origen. */
function origenSocket(): string {
  return new URL(BASE).origin;
}

/**
 * Abre y mantiene la conexión del canal en vivo mientras hay sesión.
 *
 * Una sola conexión para todo el portal, no una por pantalla: así dos
 * paneles que escuchan asignaciones distintas comparten el mismo socket en
 * vez de abrir dos handshakes. La cookie `HttpOnly` acompaña el handshake;
 * ningún JWT se expone al JavaScript del portal.
 */
export function ProveedorTiempoReal({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!usuario) {
      setSocket(null);
      return;
    }

    const conexion = io(`${origenSocket()}/tiempo-real`, {
      /* El mismo camino que la API: ahí viaja la cookie de acceso. */
      path: "/api/socket.io",
      withCredentials: true,
      transports: ["websocket"],
    });

    conexion.on("connect_error", (error: Error) => {
      console.warn(`Canal en vivo: ${error.message}`);
    });

    let sincronizacionPendiente: ReturnType<typeof setTimeout> | undefined;
    /* La ráfaga se junta acá y se vacía al disparar: un cambio que llega
       mientras la ventana corre suma su tema en vez de pisar al anterior. */
    let acumulados = new Map<string, string>();
    let ultimoActor: string | null = null;

    /** Avisa de la ráfaga juntada y deja la cuenta en cero. */
    const vaciar = () => {
      clearTimeout(sincronizacionPendiente);
      if (acumulados.size === 0) return;
      const tipos = [...acumulados.keys()];
      acumulados = new Map();
      window.dispatchEvent(
        new CustomEvent<AvisoSincronizacion>(EVENTO_SINCRONIZACION, {
          detail: {
            tipos,
            temas: [...new Set(tipos.map(temaDe))],
            actorId: ultimoActor,
          },
        }),
      );
    };

    const notificarSincronizacion = (cambio: CambioSincronizacion) => {
      acumulados.set(cambio.tipo, cambio.tipo);
      ultimoActor = cambio.actorId;

      clearTimeout(sincronizacionPendiente);
      sincronizacionPendiente = setTimeout(vaciar, VENTANA_SINCRONIZACION_MS);
    };

    conexion.on("sincronizacion:cambio", notificarSincronizacion);
    /* Cambió algo de la propia cuenta —el nombre o el correo desde Cuentas,
       o los módulos del panel—: todo eso viaja en la sesión, así que se pide
       una nueva y la barra, el menú y los permisos se rehacen solos. */
    const renovar = () => void renovarSesion();
    conexion.on("sesion:renovar", renovar);
    const cerrar = () => void cerrarSesion();
    conexion.on("sesion:cerrar", cerrar);

    setSocket(conexion);

    return () => {
      /* Lo juntado se avisa antes de cerrar, no se tira: renovar la sesión
         reconecta el canal, y el cambio que la provocó —el nombre nuevo que
         puso administración— llega en la misma ráfaga. Tirarlo dejaba la
         barra al día y la página con el dato viejo. */
      vaciar();
      conexion.off("sincronizacion:cambio", notificarSincronizacion);
      conexion.off("sesion:renovar", renovar);
      conexion.off("sesion:cerrar", cerrar);
      conexion.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario]);

  return <ContextoTiempoReal value={socket}>{children}</ContextoTiempoReal>;
}

interface RespuestaUnirse {
  ok: boolean;
  error?: string;
}

/**
 * Se une a la sala en vivo de una asignación y llama a `onEvento` con cada
 * cambio que llegue mientras el componente está montado.
 *
 * Se resuscribe solo si cambia `asignacionId` o el socket, no si cambia
 * `onEvento`: guardarlo en un ref evita el problema clásico del callback
 * inline que se recrea en cada render y dispara un unirse/salir de la sala
 * en cada uno.
 */
export function useSalaAsignacion(
  asignacionId: string | null | undefined,
  onEvento: (payload: CambioMaterial) => void,
): void {
  const socket = use(ContextoTiempoReal);
  const onEventoRef = useRef(onEvento);
  onEventoRef.current = onEvento;

  useEffect(() => {
    if (!socket || !asignacionId) return;

    const manejar = (payload: CambioMaterial) => {
      if (payload.asignacionId === asignacionId) onEventoRef.current(payload);
    };

    const unirse = () => {
      socket.emit(
        "unirse:asignacion",
        { asignacionId },
        (respuesta: RespuestaUnirse | undefined) => {
          if (!respuesta?.ok) {
            console.warn(
              `No se pudo unir a la sala de la asignación: ${respuesta?.error ?? "sin respuesta"}`,
            );
          }
        },
      );
    };

    socket.on("material:cambio", manejar);
    socket.on("connect", unirse);
    if (socket.connected) unirse();

    return () => {
      socket.off("material:cambio", manejar);
      socket.off("connect", unirse);
    };
  }, [socket, asignacionId]);
}

/** Lo que llega al canal personal cuando se califica algo del alumno. */
export interface CambioNota {
  tipo: string;
  alumnoId: string;
  cursoId: string;
  periodoId: string;
  asignacionId: string;
  actividadId: string;
  nota: number;
  actorId: string | null;
}

/** Lo que llega al canal personal cuando entra un mensaje nuevo en algún chat. */
export interface CambioChats {
  conversacionId: string;
}

/**
 * Escucha el canal personal del usuario en sesión: `nota:cambio` y
 * `chats:cambio`.
 *
 * No emite ningún `unirse:*` — a diferencia de `useSalaAsignacion`, el
 * servidor ya mete a cada socket en su propia sala al conectar
 * (`handleConnection` hace `client.join(SALA.usuario(...))`), así que acá
 * solo hace falta escuchar.
 *
 * Dos callbacks separados y no uno discriminado: cada feature (notas,
 * mensajería) le interesa un solo evento del canal personal, y pasarle los
 * dos a cada llamador solo para que descarte uno con un `if` sería más
 * ruido que las dos líneas de acá.
 */
export function useSalaUsuario(
  onNota?: (payload: CambioNota) => void,
  onChat?: (payload: CambioChats) => void,
): void {
  const socket = use(ContextoTiempoReal);
  const onNotaRef = useRef(onNota);
  onNotaRef.current = onNota;
  const onChatRef = useRef(onChat);
  onChatRef.current = onChat;

  useEffect(() => {
    if (!socket) return;

    const manejarNota = (payload: CambioNota) => onNotaRef.current?.(payload);
    const manejarChat = (payload: CambioChats) => onChatRef.current?.(payload);

    socket.on("nota:cambio", manejarNota);
    socket.on("chats:cambio", manejarChat);

    return () => {
      socket.off("nota:cambio", manejarNota);
      socket.off("chats:cambio", manejarChat);
    };
  }, [socket]);
}

/**
 * Se une a la sala en vivo de una conversación y llama a `onMensaje` con cada
 * mensaje nuevo que llegue mientras el componente está montado.
 *
 * Mismo patrón que `useSalaAsignacion`: se resuscribe solo si cambia
 * `conversacionId` o el socket.
 */
export function useSalaConversacion(
  conversacionId: string | null | undefined,
  onMensaje: (mensaje: Mensaje) => void,
): void {
  const socket = use(ContextoTiempoReal);
  const onMensajeRef = useRef(onMensaje);
  onMensajeRef.current = onMensaje;

  useEffect(() => {
    if (!socket || !conversacionId) return;

    const manejar = (mensaje: Mensaje) => {
      if (mensaje.conversacionId === conversacionId) onMensajeRef.current(mensaje);
    };

    const unirse = () => {
      socket.emit(
        "unirse:conversacion",
        { conversacionId },
        (respuesta: RespuestaUnirse | undefined) => {
          if (!respuesta?.ok) {
            console.warn(
              `No se pudo unir a la sala de la conversación: ${respuesta?.error ?? "sin respuesta"}`,
            );
          }
        },
      );
    };

    socket.on("mensaje", manejar);
    socket.on("connect", unirse);
    if (socket.connected) unirse();

    return () => {
      socket.off("mensaje", manejar);
      socket.off("connect", unirse);
    };
  }, [socket, conversacionId]);
}

/** Lo que llega a la sala del aula cuando hay actividad nueva en su foro. */
export interface CambioForo {
  tipo: string;
  postId: string;
  aulaId: string;
  /** Quien provocó el cambio; null si lo originó un proceso de fondo. */
  actorId: string | null;
}

/**
 * Ventana en la que los avisos del foro se juntan en uno solo. Un hilo con
 * votos y respuestas llegando a la vez pediría lo mismo diez veces seguidas.
 */
const VENTANA_FORO_MS = 300;

/**
 * Se une a la sala en vivo del foro de un aula y llama a `onEvento` con cada
 * cambio que llegue mientras el componente está montado.
 *
 * Mismo patrón que `useSalaAsignacion`: se resuscribe solo si cambia
 * `aulaId` o el socket.
 */
export function useSalaAula(
  aulaId: string | null | undefined,
  onEvento: (payload: CambioForo) => void,
): void {
  const socket = use(ContextoTiempoReal);
  const { usuario } = useSesion();
  const miId = usuario?.id;
  const onEventoRef = useRef(onEvento);
  onEventoRef.current = onEvento;

  useEffect(() => {
    if (!socket || !aulaId) return;

    let pendiente: ReturnType<typeof setTimeout> | undefined;

    const manejar = (payload: CambioForo) => {
      if (payload.aulaId !== aulaId) return;
      /* Lo que uno mismo hizo ya lo recargó la acción que lo provocó: volver
         a pedirlo por el eco del socket es un viaje de más. */
      if (payload.actorId && payload.actorId === miId) return;

      clearTimeout(pendiente);
      pendiente = setTimeout(
        () => onEventoRef.current(payload),
        VENTANA_FORO_MS,
      );
    };

    const unirse = () => {
      socket.emit(
        "unirse:aula",
        { aulaId },
        (respuesta: RespuestaUnirse | undefined) => {
          if (!respuesta?.ok) {
            console.warn(
              `No se pudo unir a la sala del aula: ${respuesta?.error ?? "sin respuesta"}`,
            );
          }
        },
      );
    };

    socket.on("foro:cambio", manejar);
    socket.on("connect", unirse);
    if (socket.connected) unirse();

    return () => {
      clearTimeout(pendiente);
      socket.off("foro:cambio", manejar);
      socket.off("connect", unirse);
    };
  }, [socket, aulaId, miId]);
}
