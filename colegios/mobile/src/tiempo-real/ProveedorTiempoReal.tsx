import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { renovarSesion } from '@/api/cliente';
import { ORIGEN_API } from '@/api/config';
import { tokenAcceso } from '@/api/tokens';
import { useSesion } from '@/sesion/ProveedorSesion';
import { avisarSincronizacion, temaDe, type TemaSincronizacion } from './sincronizacion';

/**
 * El canal en vivo de la app: el mismo gateway de socket.io que usan los
 * portales web (`/tiempo-real`, ruta `/api/socket.io`), con las mismas salas
 * y los mismos eventos.
 *
 * Lo único distinto es cómo se autentica el handshake. La web confía en la
 * cookie `HttpOnly`; la app manda el JWT en `auth.token`, que el backend ya
 * acepta. Se pasa como función para que cada reconexión lea el token vigente
 * y no el que había al abrir.
 */

const ContextoTiempoReal = createContext<Socket | null>(null);

/* Ráfagas de cambios en una sola recarga por pantalla, como en la web. */
const VENTANA_SINCRONIZACION_MS = 250;

export function ProveedorTiempoReal({ children }: { children: ReactNode }) {
  const { usuario, salir, revalidar } = useSesion();
  const usuarioId = usuario?.id ?? null;
  const [abierto, setAbierto] = useState<{ usuarioId: string; socket: Socket } | null>(null);
  /* Sin sesión, o con la de otra cuenta, no hay socket que ofrecer: se deriva
     en vez de vaciarlo desde el efecto. */
  const socket = abierto && abierto.usuarioId === usuarioId ? abierto.socket : null;

  const cerrarSesion = useEffectEvent(() => void salir());
  const revalidarAcceso = useEffectEvent(() => void revalidar());

  /* Depende del id y no del objeto: renovar el acceso cada quince minutos
     cambia el objeto `usuario`, y eso no es motivo para reabrir el socket. */
  useEffect(() => {
    if (!usuarioId) return;

    const conexion = io(`${ORIGEN_API}/tiempo-real`, {
      path: '/api/socket.io',
      transports: ['websocket'],
      auth: (responder) => responder({ token: tokenAcceso() }),
    });

    /* El servidor desconecta cuando vence el JWT del handshake o si lo
       rechaza. socket.io no reconecta tras un corte del servidor: se
       renueva el acceso y se vuelve a abrir a mano. */
    let renovando = false;
    const renovarYReconectar = async () => {
      if (renovando) return;
      renovando = true;
      try {
        if (await renovarSesion()) conexion.connect();
      } catch {
        /* Sin red: socket.io reintentará solo al volver la conexión. */
      } finally {
        renovando = false;
      }
    };

    conexion.on('connect_error', (error: Error) => {
      if (error.message === 'No autorizado') void renovarYReconectar();
    });
    conexion.on('sesion:renovar', () => void renovarYReconectar());
    conexion.on('sesion:cerrar', () => cerrarSesion());

    /* Si administración dio o quitó un permiso mientras el socket estaba
       caído (túnel, cambio de red), el `sesion:renovar` se perdió: cada
       reconexión vuelve a preguntar quién es la cuenta. La primera conexión
       no, porque la sesión acaba de leerse al entrar. */
    let conectoAntes = false;
    conexion.on('connect', () => {
      if (conectoAntes) revalidarAcceso();
      conectoAntes = true;
    });

    /* Sincronización académica: el servidor solo dice qué cambió; cada
       consulta abierta vuelve a pedir su dato a la API. */
    let pendiente: ReturnType<typeof setTimeout> | undefined;
    let temas = new Set<TemaSincronizacion>();
    const vaciar = () => {
      clearTimeout(pendiente);
      if (temas.size === 0) return;
      const lote = [...temas];
      temas = new Set();
      avisarSincronizacion(lote);
    };
    conexion.on('sincronizacion:cambio', (cambio: { tipo: string }) => {
      temas.add(temaDe(cambio.tipo));
      clearTimeout(pendiente);
      pendiente = setTimeout(vaciar, VENTANA_SINCRONIZACION_MS);
    });

    /* En segundo plano el sistema corta el socket y los avisos de ese rato se
       pierden. Al volver se reconecta y se recarga todo lo que está abierto:
       es la única forma de no enseñar datos viejos. */
    let estadoPrevio = AppState.currentState;
    const suscripcion = AppState.addEventListener('change', (estado) => {
      const vuelve = estadoPrevio !== 'active' && estado === 'active';
      estadoPrevio = estado;
      if (!vuelve) return;
      if (!conexion.connected) conexion.connect();
      /* Los permisos también pudieron cambiar en ese rato (p. ej. le quitaron
         Asistencia y el escáner de «Mi horario» debe desaparecer). */
      revalidarAcceso();
      avisarSincronizacion(null);
    });

    /* Se ofrece a las pantallas al conectar por primera vez: antes no hay sala
       a la que unirse. Las reconexiones siguientes las atiende cada sala con
       su propio `connect`. */
    conexion.once('connect', () => setAbierto({ usuarioId, socket: conexion }));

    return () => {
      vaciar();
      suscripcion.remove();
      conexion.removeAllListeners();
      conexion.disconnect();
    };
  }, [usuarioId]);

  return <ContextoTiempoReal value={socket}>{children}</ContextoTiempoReal>;
}

export function useSocket(): Socket | null {
  return use(ContextoTiempoReal);
}

/* ── Salas ─────────────────────────────────────────────────────────── */

type TipoSala = 'asignacion' | 'aula' | 'conversacion';

/**
 * Se une a una sala y escucha un evento mientras la pantalla está montada.
 *
 * Vuelve a unirse en cada reconexión: el servidor olvida las salas de un
 * socket al cerrarse, y el teléfono reconecta a menudo (ascensor, cambio de
 * Wi-Fi a datos, segundo plano).
 */
export function useSala<T>(
  tipo: TipoSala,
  id: string | null | undefined,
  evento: string,
  alRecibir: (carga: T) => void,
): void {
  const socket = useSocket();
  /* Un callback escrito en línea cambia en cada render: leerlo como evento
     evita salir y volver a unirse a la sala en cada pintada. */
  const recibir = useEffectEvent(alRecibir);

  useEffect(() => {
    if (!socket || !id) return;

    const unirse = () => {
      socket.emit(`unirse:${tipo}`, { [`${tipo}Id`]: id });
    };
    const manejar = (carga: T) => recibir(carga);

    socket.on(evento, manejar);
    socket.on('connect', unirse);
    if (socket.connected) unirse();

    return () => {
      socket.off(evento, manejar);
      socket.off('connect', unirse);
    };
  }, [socket, tipo, id, evento]);
}

/** Cambios de material, actividades y anuncios de un curso. */
export interface CambioMaterial {
  tipo: string;
  asignacionId: string;
  leccionId?: string;
  unidadId?: string;
  actividadId?: string;
  anuncioId?: string;
  actorId: string | null;
}

export function useSalaAsignacion(
  asignacionId: string | null | undefined,
  alCambiar: (cambio: CambioMaterial) => void,
): void {
  useSala<CambioMaterial>('asignacion', asignacionId, 'material:cambio', (cambio) => {
    if (cambio.asignacionId === asignacionId) alCambiar(cambio);
  });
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

/**
 * El canal personal: el servidor mete cada socket en la sala de su usuario al
 * conectar, así que basta con escuchar.
 */
export function useSalaUsuario(
  alCambiarNota?: (cambio: CambioNota) => void,
  alCambiarChats?: (cambio: { conversacionId: string }) => void,
): void {
  const socket = useSocket();
  const recibirNota = useEffectEvent((cambio: CambioNota) => alCambiarNota?.(cambio));
  const recibirChats = useEffectEvent((cambio: { conversacionId: string }) =>
    alCambiarChats?.(cambio),
  );

  useEffect(() => {
    if (!socket) return;
    const nota = (cambio: CambioNota) => recibirNota(cambio);
    const chats = (cambio: { conversacionId: string }) => recibirChats(cambio);
    socket.on('nota:cambio', nota);
    socket.on('chats:cambio', chats);
    return () => {
      socket.off('nota:cambio', nota);
      socket.off('chats:cambio', chats);
    };
  }, [socket]);
}
