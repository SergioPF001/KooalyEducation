import { API_URL } from './config';
import { ErrorApi, type CuerpoError } from './errores';
import {
  accesoPorVencer,
  borrarTokens,
  guardarTokens,
  leerRefresco,
  tokenAcceso,
  type ParDeTokens,
} from './tokens';

/**
 * Cliente HTTP de la app, hermano del de los portales web
 * (`packages/api/src/cliente.ts`). Cambia el transporte de la sesión y nada
 * más:
 *
 *  · La web manda cookies `HttpOnly`; la app manda `Authorization: Bearer`
 *    con el token de acceso en memoria, y se identifica con `X-Cliente:
 *    movil` para que el servidor le entregue los tokens en el cuerpo.
 *
 *  · El refresco sigue siendo de vuelo único. El backend rota el token de
 *    refresco en cada uso y, si ve uno ya rotado, revoca la familia entera:
 *    dos refrescos simultáneos con el mismo token cerrarían la sesión de
 *    alguien que no hizo nada.
 */

export interface UsuarioSesion {
  id: string;
  email: string;
  nombres: string;
  apellidos: string;
  avatarUrl: string | null;
  roles: string[];
  debeCambiarContrasena: boolean;
  superAdmin: boolean;
}

export interface RespuestaAccesoMovil extends ParDeTokens {
  usuario: UsuarioSesion;
  expiraRefrescoEn: string;
}

export interface DesafioMfa {
  requiereMfa: true;
  desafioId: string;
}

export interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  cuerpo?: unknown;
  senal?: AbortSignal;
  /** Ruta sin sesión: acceso, recuperación. No lleva token ni lo renueva. */
  publica?: boolean;
  /** No reintentar tras un 401; lo usa el reintento mismo. */
  sinReintento?: boolean;
  cabeceras?: Record<string, string>;
}

/* ── Avisos de sesión ──────────────────────────────────────────────── */

type OyenteSesion = (usuario: UsuarioSesion | null) => void;
const oyentes = new Set<OyenteSesion>();

/** El proveedor de sesión se entera aquí de un refresco o de una sesión muerta. */
export function alCambiarSesion(oyente: OyenteSesion): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

function anunciar(usuario: UsuarioSesion | null): void {
  for (const oyente of oyentes) oyente(usuario);
}

/* ── Transporte ────────────────────────────────────────────────────── */

export async function bruto(
  ruta: string,
  opciones: Opciones = {},
): Promise<Response> {
  const cabeceras: Record<string, string> = {
    Accept: 'application/json',
    'X-Cliente': 'movil',
    ...opciones.cabeceras,
  };
  if (opciones.cuerpo !== undefined) {
    cabeceras['Content-Type'] = 'application/json';
  }
  const token = opciones.publica ? null : tokenAcceso();
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  try {
    return await fetch(`${API_URL}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: cabeceras,
      signal: opciones.senal,
      body:
        opciones.cuerpo === undefined
          ? undefined
          : JSON.stringify(opciones.cuerpo),
    });
  } catch (error) {
    /* Abortar lo hace la pantalla al desmontarse: no es un fallo de red. */
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw ErrorApi.sinConexion();
  }
}

export async function leerError(respuesta: Response): Promise<ErrorApi> {
  let cuerpo: CuerpoError;
  try {
    cuerpo = (await respuesta.json()) as CuerpoError;
  } catch {
    cuerpo = {
      codigo: respuesta.status >= 500 ? 'ERROR_INTERNO' : 'CONFLICTO',
      mensaje: `El servidor respondió ${respuesta.status}`,
      peticionId: respuesta.headers.get('x-request-id'),
    };
  }
  return new ErrorApi(cuerpo, respuesta.status);
}

/* ── Refresco ──────────────────────────────────────────────────────── */

let refrescoEnVuelo: Promise<UsuarioSesion | null> | null = null;

/**
 * Pide un par nuevo con el token de refresco guardado.
 *
 * Devuelve `null` si no hay sesión que refrescar o el servidor la dio por
 * muerta (y entonces borra los tokens). Lanza `ErrorApi` si no hubo
 * respuesta: sin red no se cierra la sesión de nadie, solo se informa.
 */
export function refrescar(): Promise<UsuarioSesion | null> {
  refrescoEnVuelo ??= (async () => {
    try {
      const tokenRefresco = await leerRefresco();
      if (!tokenRefresco) return null;

      const respuesta = await bruto('/auth/refrescar', {
        metodo: 'POST',
        cuerpo: { tokenRefresco },
        publica: true,
      });
      if ([400, 401, 403].includes(respuesta.status)) {
        await borrarTokens();
        return null;
      }
      if (!respuesta.ok) throw await leerError(respuesta);

      const datos = (await respuesta.json()) as RespuestaAccesoMovil;
      await guardarTokens(datos);
      return datos.usuario;
    } finally {
      /* En una microtarea y no al volver de `await`: quien llegue mientras
         tanto reutiliza esta promesa en vez de gastar el token ya rotado. */
      queueMicrotask(() => {
        refrescoEnVuelo = null;
      });
    }
  })();
  return refrescoEnVuelo;
}

/** Renueva y avisa a la app. `true` si quedó un acceso vigente. */
async function renovar(): Promise<boolean> {
  const usuario = await refrescar();
  anunciar(usuario);
  return usuario !== null;
}

/**
 * Lo pide el canal en vivo cuando el servidor avisa de que cambió algo de la
 * cuenta (roles, nombre): los roles viajan en el token.
 */
export async function renovarSesion(): Promise<boolean> {
  return renovar();
}

/* ── Peticiones ────────────────────────────────────────────────────── */

/**
 * Como `pedir`, pero devuelve la respuesta sin leer.
 *
 * Renueva el acceso antes de que venza —en el teléfono la app pasa horas en
 * segundo plano y vuelve con el token caducado— y, si aun así llega un 401,
 * renueva y reintenta una vez.
 */
export async function pedirCrudo(
  ruta: string,
  opciones: Opciones = {},
): Promise<Response> {
  if (!opciones.publica && accesoPorVencer()) {
    if (!(await renovar())) throw sesionCerrada();
  }

  let respuesta = await bruto(ruta, opciones);

  if (
    respuesta.status === 401 &&
    !opciones.publica &&
    !opciones.sinReintento
  ) {
    if (!(await renovar())) throw sesionCerrada();
    respuesta = await bruto(ruta, { ...opciones, sinReintento: true });
  }

  /* Una lectura frenada por el límite se reintenta una vez, cuando el
     servidor dice; las escrituras no, repetir un «guardar» lo decide quien
     lo pulsó. */
  const metodo = opciones.metodo ?? 'GET';
  if (respuesta.status === 429 && metodo === 'GET' && !opciones.senal?.aborted) {
    const segundos = Number(respuesta.headers.get('Retry-After')) || 2;
    await new Promise((resolver) =>
      setTimeout(resolver, Math.min(segundos, 5) * 1000),
    );
    if (!opciones.senal?.aborted) {
      respuesta = await bruto(ruta, { ...opciones, sinReintento: true });
    }
  }

  if (!respuesta.ok) throw await leerError(respuesta);
  return respuesta;
}

/**
 * Petición a la API. Lanza `ErrorApi`; devuelve `undefined` en un 204 y
 * `null` si el cuerpo viene vacío (un controlador de Nest que resuelve
 * `null`).
 */
export async function pedir<T>(
  ruta: string,
  opciones: Opciones = {},
): Promise<T> {
  const respuesta = await pedirCrudo(ruta, opciones);
  if (respuesta.status === 204) return undefined as T;
  const texto = await respuesta.text();
  if (!texto) return null as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw ErrorApi.ilegible(respuesta.status, respuesta.headers.get('x-request-id'));
  }
}

function sesionCerrada(): ErrorApi {
  return new ErrorApi(
    {
      codigo: 'NO_AUTORIZADO',
      mensaje: 'Tu sesión expiró. Vuelve a ingresar.',
      peticionId: null,
    },
    401,
  );
}
