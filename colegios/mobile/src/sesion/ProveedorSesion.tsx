import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as auth from '@/api/auth';
import type { Actor } from '@/api/auth';
import {
  alCambiarSesion,
  refrescar,
  type DesafioMfa,
  type UsuarioSesion,
} from '@/api/cliente';
import { ErrorApi } from '@/api/errores';
import { MENSAJE_SIN_APP, portalMovilDe, type PortalMovil } from './roles';

/**
 * Estado de la sesión.
 *
 *  · `comprobando`: al abrir, mientras se canjea el refresco guardado. La
 *    pantalla de bienvenida del sistema sigue visible.
 *  · `sin-conexion`: había sesión guardada pero el servidor no respondió. No
 *    se cierra la sesión por estar sin red; se ofrece reintentar.
 *  · `lista`: con o sin usuario, ya se sabe.
 */
export type FaseSesion = 'comprobando' | 'sin-conexion' | 'lista';

export interface EstadoSesion {
  fase: FaseSesion;
  usuario: UsuarioSesion | null;
  actor: Actor | null;
  portal: PortalMovil | null;
  entrar: (email: string, contrasena: string) => Promise<DesafioMfa | null>;
  verificarMfa: (desafioId: string, codigo: string) => Promise<void>;
  salir: () => Promise<void>;
  reintentar: () => void;
  puede: (permiso: string) => boolean;
  /**
   * Vuelve a preguntar al servidor quién es la cuenta y pone al día sus roles
   * y permisos si cambiaron. Para cuando el aviso en vivo pudo perderse: la
   * app volvió del segundo plano, el socket se reconectó o el servidor
   * rechazó algo que la pantalla creía permitido.
   */
  revalidar: () => Promise<void>;
}

/* Mismos roles y permisos: no hace falta repintar nada. */
function mismoAcceso(a: Actor, b: Actor): boolean {
  const igual = (x: readonly string[], y: readonly string[]) =>
    x.length === y.length && [...x].sort().join('\n') === [...y].sort().join('\n');
  return (
    a.usuarioId === b.usuarioId &&
    a.docenteId === b.docenteId &&
    a.alumnoId === b.alumnoId &&
    a.apoderadoId === b.apoderadoId &&
    igual(a.roles, b.roles) &&
    igual(a.permisos, b.permisos)
  );
}

const ContextoSesion = createContext<EstadoSesion | null>(null);

export function useSesion(): EstadoSesion {
  const estado = use(ContextoSesion);
  if (!estado) throw new Error('useSesion necesita <ProveedorSesion> por encima');
  return estado;
}

function errorSinApp(): ErrorApi {
  return new ErrorApi(
    { codigo: 'SIN_PERMISO', mensaje: MENSAJE_SIN_APP, peticionId: null },
    403,
  );
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [fase, setFase] = useState<FaseSesion>('comprobando');
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [actor, setActor] = useState<Actor | null>(null);
  const [intento, setIntento] = useState(0);
  /* Cada cambio de sesión invalida lo que estuviera resolviendo el anterior:
     un `yo()` lento de la sesión vieja no puede pisar a la nueva. */
  const revision = useRef(0);

  const cerrarLocal = useCallback(() => {
    revision.current += 1;
    setUsuario(null);
    setActor(null);
  }, []);

  /**
   * Acepta una sesión recién abierta o renovada.
   *
   * Comprueba en el servidor quién es (`/auth/yo`) antes de montar nada, y
   * cierra la sesión si la cuenta no tiene portal en la app: un administrador
   * no se queda dentro ni un instante.
   */
  const aceptar = useCallback(
    async (nuevo: UsuarioSesion) => {
      const actual = ++revision.current;
      if (!portalMovilDe(nuevo.roles)) {
        await auth.cerrarSesion();
        cerrarLocal();
        throw errorSinApp();
      }
      const quien = await auth.yo();
      if (actual !== revision.current) return;
      if (quien.usuarioId !== nuevo.id || !portalMovilDe(quien.roles)) {
        await auth.cerrarSesion();
        cerrarLocal();
        throw errorSinApp();
      }
      setUsuario({ ...nuevo, roles: quien.roles });
      setActor(quien);
    },
    [cerrarLocal],
  );

  /* Al abrir: se canjea el refresco guardado en el almacén seguro. */
  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        const sesion = await refrescar();
        if (!vigente) return;
        if (sesion) await aceptar(sesion);
        if (vigente) setFase('lista');
      } catch (error) {
        if (!vigente) return;
        if (error instanceof ErrorApi && error.codigo === 'SIN_CONEXION') {
          setFase('sin-conexion');
        } else {
          cerrarLocal();
          setFase('lista');
        }
      }
    })();
    return () => {
      vigente = false;
    };
  }, [aceptar, cerrarLocal, intento]);

  /* El cliente avisa cuando renovó el acceso o la sesión murió sola (un 401
     sin refresco posible, o la cerraron desde otro dispositivo). */
  useEffect(
    () =>
      alCambiarSesion((nuevo) => {
        if (!nuevo) {
          cerrarLocal();
          return;
        }
        /* Una renovación de rutina no vacía la pantalla: se actualiza el
           usuario y se vuelve a pedir el actor por si cambiaron los roles. */
        aceptar(nuevo).catch(() => cerrarLocal());
      }),
    [aceptar, cerrarLocal],
  );

  const entrar = useCallback(
    async (email: string, contrasena: string) => {
      const resultado = await auth.iniciarSesion(email, contrasena);
      if ('requiereMfa' in resultado) return resultado;
      await aceptar(resultado);
      return null;
    },
    [aceptar],
  );

  const verificarMfa = useCallback(
    async (desafioId: string, codigo: string) => {
      await aceptar(await auth.verificarMfa(desafioId, codigo));
    },
    [aceptar],
  );

  const salir = useCallback(async () => {
    await auth.cerrarSesion();
    cerrarLocal();
  }, [cerrarLocal]);

  const reintentar = useCallback(() => {
    setFase('comprobando');
    setIntento((n) => n + 1);
  }, []);

  const puede = useCallback(
    (permiso: string) => actor?.permisos.includes(permiso) ?? false,
    [actor],
  );

  /* El servidor lee roles y permisos en cada petición, sin caché: basta con
     `/auth/yo` para que la app muestre o esconda al momento lo que
     administración acaba de dar o quitar, sin renovar el acceso. */
  const usuarioId = usuario?.id ?? null;
  const revalidar = useCallback(async () => {
    if (!usuarioId) return;
    /* Si entre tanto se cerró o cambió la sesión, la respuesta ya no vale. */
    const actual = revision.current;
    let quien: Actor;
    try {
      quien = await auth.yo();
    } catch {
      /* Sin red o sesión vencida: lo resuelve el cliente al renovar. */
      return;
    }
    if (actual !== revision.current) return;
    if (quien.usuarioId !== usuarioId || !portalMovilDe(quien.roles)) {
      await auth.cerrarSesion();
      cerrarLocal();
      return;
    }
    setActor((previo) => (previo && mismoAcceso(previo, quien) ? previo : quien));
    setUsuario((previo) =>
      previo && previo.roles.join('\n') !== quien.roles.join('\n') ? { ...previo, roles: quien.roles } : previo,
    );
  }, [usuarioId, cerrarLocal]);

  const valor = useMemo<EstadoSesion>(
    () => ({
      fase,
      usuario,
      actor,
      portal: actor ? portalMovilDe(actor.roles) : null,
      entrar,
      verificarMfa,
      salir,
      reintentar,
      puede,
      revalidar,
    }),
    [fase, usuario, actor, entrar, verificarMfa, salir, reintentar, puede, revalidar],
  );

  return <ContextoSesion value={valor}>{children}</ContextoSesion>;
}
