import {
  esRechazoDeDesafio,
  prepararDesafio,
  tomarDesafio,
  type Desafio,
} from "./desafio";
import { ErrorApi, type CuerpoError } from "./errores";

/**
 * Cliente HTTP de los cuatro portales.
 *
 * Tres decisiones que conviene tener presentes:
 *
 *  · Los tokens de los portales viven exclusivamente en cookies `HttpOnly`.
 *    JavaScript no puede leerlos ni guardarlos en `localStorage`; el navegador
 *    los adjunta en cada petición con `credentials: 'include'`.
 *
 *  · El refresco es de vuelo único. Si cinco peticiones caducan a la vez, las
 *    cinco reciben 401 y sin coordinación dispararían cinco refrescos; el
 *    backend rota el token en cada uno, así que cuatro se encontrarían con un
 *    token ya rotado y cerrarían la sesión de un usuario que no hizo nada.
 *
 *  · `credentials: 'include'` en todo: sin eso el navegador no manda la cookie
 *    de refresco, y la sesión se caería a los quince minutos exactos.
 */

/* Exportada porque la subida de archivos no pasa por `pedir`: usa
   `XMLHttpRequest` para poder informar del progreso, y necesita la misma raíz. */
export const BASE: string =
  (import.meta.env?.VITE_API_URL as string | undefined) ??
  (import.meta.env?.MODE === 'network'
    ? `${window.location.origin}/api/v1`
    : "http://localhost:3000/api/v1");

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

interface RespuestaAcceso {
  usuario: UsuarioSesion;
}

export interface DesafioMfa {
  requiereMfa: true;
  desafioId: string;
}

export type ResultadoInicioSesion = UsuarioSesion | DesafioMfa;

let refrescoEnVuelo: Promise<RespuestaAcceso | null> | null = null;

/** Avisa a la aplicación de que la sesión se acabó, para que vuelva al login. */
type OyenteSesion = (usuario: UsuarioSesion | null) => void;
const oyentes = new Set<OyenteSesion>();

export function alCambiarSesion(oyente: OyenteSesion): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

function anunciar(usuario: UsuarioSesion | null): void {
  for (const oyente of oyentes) oyente(usuario);
}

interface Opciones {
  metodo?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  cuerpo?: unknown;
  senal?: AbortSignal;
  /** No intentar refrescar ante un 401. Lo usan el propio refresco y el login. */
  sinReintento?: boolean;
  /** Devuelve el cuerpo sin interpretar; lo usan las descargas de archivos. */
  comoBlob?: boolean;
  /** Cabeceras extra; la descarga por tramos manda aquí su `Range`. */
  cabeceras?: Record<string, string>;
}

async function bruto(ruta: string, opciones: Opciones = {}): Promise<Response> {
  const cabeceras: Record<string, string> = { ...opciones.cabeceras };
  if (opciones.cuerpo !== undefined) {
    cabeceras["Content-Type"] = "application/json";
  }
  try {
    return await fetch(`${BASE}${ruta}`, {
      method: opciones.metodo ?? "GET",
      headers: cabeceras,
      credentials: "include",
      signal: opciones.senal,
      body:
        opciones.cuerpo === undefined
          ? undefined
          : JSON.stringify(opciones.cuerpo),
    });
  } catch (error) {
    /* Una petición abortada no es un fallo de red: la cancela el componente al
       desmontarse, y tratarla como error pintaría un aviso rojo al navegar. */
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw ErrorApi.sinConexion();
  }
}

async function leerError(respuesta: Response): Promise<ErrorApi> {
  let cuerpo: CuerpoError;
  try {
    cuerpo = (await respuesta.json()) as CuerpoError;
  } catch {
    /* Un proxy o el propio servidor pueden devolver HTML en un 502, y entonces
       `json()` estalla. Se construye algo coherente en vez de propagar eso. */
    cuerpo = {
      codigo: respuesta.status >= 500 ? "ERROR_INTERNO" : "CONFLICTO",
      mensaje: `El servidor respondió ${respuesta.status}`,
      peticionId: respuesta.headers.get("x-request-id"),
    };
  }
  return new ErrorApi(cuerpo, respuesta.status);
}

/**
 * Pide un token de acceso nuevo con la cookie de refresco.
 *
 * Devuelve `null` si no hay sesión que refrescar, que es el caso normal la
 * primera vez que alguien abre el portal.
 */
/**
 * Pide un token nuevo y avisa a la aplicación con el usuario actualizado.
 *
 * Los roles y permisos viajan dentro del token, así que cuando la dirección
 * le da o le quita un módulo a alguien, su sesión sigue con los viejos hasta
 * que pida otro. El servidor avisa por el canal en vivo y esto lo pide en el
 * acto: el menú cambia sin cerrar sesión.
 */
export async function renovarSesion(): Promise<void> {
  const datos = await refrescar();
  if (datos) anunciar(datos.usuario);
}

export async function refrescar(): Promise<RespuestaAcceso | null> {
  refrescoEnVuelo ??= (async () => {
    try {
      const renovar = async (): Promise<RespuestaAcceso | null> => {
        const respuesta = await bruto("/auth/refrescar", {
          metodo: "POST",
          sinReintento: true,
        });
        if (!respuesta.ok) return null;
        return (await respuesta.json()) as RespuestaAcceso;
      };
      // Serializa las pestañas del mismo origen: comparten la cookie que rota
      // el servidor. La siguiente renovación recibe la cookie recién emitida.
      return typeof navigator !== "undefined" && navigator.locks
        ? await navigator.locks.request("kooaly:sesion:refrescar", renovar)
        : await renovar();
    } catch {
      return null;
    } finally {
      /* Se limpia en el `finally` y no tras el `await` de quien llama: si
         quedara puesta, el siguiente refresco reutilizaría un token viejo. */
      queueMicrotask(() => {
        refrescoEnVuelo = null;
      });
    }
  })();

  return refrescoEnVuelo;
}

/**
 * Petición a la API. Lanza `ErrorApi`; devuelve `undefined` en un 204.
 *
 * Un handler que devuelve `null` —una entrega que no existe todavía, un
 * cuestionario sin definir— llega con 200 y el cuerpo vacío: así responde
 * Nest a un controlador que resuelve `null` o `undefined`, sin envolverlo en
 * el texto `"null"`. Pedir el cuerpo como texto primero y parsearlo solo si
 * no está vacío evita que ese vacío se lea como un JSON roto —y con
 * `pedirCrudo` convirtiendo cualquier excepción que no sea `ErrorApi` en «sin
 * conexión», ese error de parseo se disfrazaba de backend caído—.
 */
export async function pedir<T>(
  ruta: string,
  opciones: Opciones = {},
): Promise<T> {
  const respuesta = await pedirCrudo(ruta, opciones);

  if (respuesta.status === 204) return undefined as T;
  if (opciones.comoBlob) return (await respuesta.blob()) as T;

  const texto = await respuesta.text();
  if (!texto) return null as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw ErrorApi.ilegible(respuesta.status, respuesta.headers.get("x-request-id"));
  }
}

/**
 * Como `pedir`, pero devuelve la respuesta sin leer.
 *
 * Renueva el token ante un 401 y convierte los fallos en `ErrorApi` igual que
 * `pedir`; el cuerpo y las cabeceras quedan para quien llama. Lo necesita la
 * descarga por tramos, que además del cuerpo lee `Content-Range`.
 */
export async function pedirCrudo(
  ruta: string,
  opciones: Opciones = {},
): Promise<Response> {
  let respuesta = await bruto(ruta, opciones);

  if (respuesta.status === 401 && !opciones.sinReintento) {
    const renovada = await refrescar();
    if (renovada) {
      anunciar(renovada.usuario);
      respuesta = await bruto(ruta, { ...opciones, sinReintento: true });
    } else {
      anunciar(null);
    }
  }

  /* Una lectura frenada por el límite se reintenta una vez, cuando el
     servidor dice que se renueva la ventana —con tope de unos segundos—: una
     ráfaga de consultas no tiene por qué terminar en un aviso rojo. Las
     escrituras no: repetir un «guardar» lo decide la persona. */
  const metodo = opciones.metodo ?? "GET";
  if (respuesta.status === 429 && metodo === "GET" && !opciones.senal?.aborted) {
    const segundos = Number(respuesta.headers.get("Retry-After")) || 2;
    await new Promise<void>((resolver) => {
      const espera = setTimeout(resolver, Math.min(segundos, 5) * 1000);
      opciones.senal?.addEventListener(
        "abort",
        () => {
          clearTimeout(espera);
          resolver();
        },
        { once: true },
      );
    });
    if (!opciones.senal?.aborted) respuesta = await bruto(ruta, { ...opciones, sinReintento: true });
  }

  if (!respuesta.ok) throw await leerError(respuesta);
  return respuesta;
}

/** El desafío anti-bots del acceso; lo resuelve `desafio.ts`. */
export async function pedirDesafio(): Promise<Desafio | { activo: false }> {
  const respuesta = await bruto("/auth/desafio", { sinReintento: true });
  if (!respuesta.ok) throw await leerError(respuesta);
  return (await respuesta.json()) as Desafio | { activo: false };
}

/** Empieza a resolver el desafío del acceso mientras la persona escribe. */
export function prepararDesafioDeAcceso(): void {
  prepararDesafio(pedirDesafio);
}

/**
 * Una escritura pública protegida por el desafío. Si el servidor lo rechaza
 * —venció mientras el formulario estuvo abierto, o ya se usó—, se reintenta
 * una sola vez con uno nuevo; cualquier otro error sale tal cual.
 */
async function conDesafio(
  ruta: string,
  cuerpo: Record<string, unknown>,
): Promise<Response> {
  const enviar = async () =>
    bruto(ruta, {
      metodo: "POST",
      cuerpo: { ...cuerpo, desafio: await tomarDesafio(pedirDesafio) },
      sinReintento: true,
    });
  const primera = await enviar();
  if (primera.ok) return primera;
  const error = await leerError(primera);
  if (!esRechazoDeDesafio(error)) throw error;
  const segunda = await enviar();
  if (!segunda.ok) throw await leerError(segunda);
  return segunda;
}

/** Pide el código de recuperación de contraseña, con su desafío. */
export async function solicitarRecuperacion(email: string): Promise<void> {
  await conDesafio("/auth/recuperar", { email });
}

export async function iniciarSesion(
  email: string,
  contrasena: string,
): Promise<ResultadoInicioSesion> {
  const respuesta = await conDesafio("/auth/iniciar-sesion", { email, contrasena });

  const datos = (await respuesta.json()) as RespuestaAcceso | DesafioMfa;
  if ('requiereMfa' in datos) return datos;
  anunciar(datos.usuario);
  return datos.usuario;
}

/** Verifica el OTP que se emitió tras una contraseña válida de rol privilegiado. */
export async function verificarMfa(
  desafioId: string,
  codigo: string,
): Promise<UsuarioSesion> {
  const respuesta = await bruto('/auth/verificar-mfa', {
    metodo: 'POST',
    cuerpo: { desafioId, codigo },
    sinReintento: true,
  });
  if (!respuesta.ok) throw await leerError(respuesta);
  const datos = (await respuesta.json()) as RespuestaAcceso;
  anunciar(datos.usuario);
  return datos.usuario;
}

export async function cerrarSesion(): Promise<void> {
  try {
    await bruto("/auth/cerrar-sesion", { metodo: "POST", sinReintento: true });
  } finally {
    /* Aunque el servidor falle, la sesión local se cierra: si el usuario pulsó
       «salir», lo último que debe pasar es que siga dentro. */
    anunciar(null);
  }
}
