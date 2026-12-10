/** Error de la API con el mensaje listo para mostrar. */
export class ErrorApi extends Error {
  readonly estado: number

  constructor(estado: number, mensaje: string) {
    super(mensaje)
    this.estado = estado
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * Llama a empresa-api en el mismo origen (`/api/v1`). La sesión viaja sola en
 * su cookie HttpOnly; aquí no se guarda ningún token.
 */
export async function api<T = unknown>(ruta: string, metodo: Metodo = 'GET', cuerpo?: unknown): Promise<T> {
  let respuesta: Response
  try {
    respuesta = await fetch(`/api/v1${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.')
  }
  if (respuesta.status === 204) return undefined as T
  const datos: unknown = await respuesta.json().catch(() => null)
  if (!respuesta.ok) throw new ErrorApi(respuesta.status, mensajeDe(datos, respuesta.status))
  return datos as T
}

function mensajeDe(datos: unknown, estado: number): string {
  const mensaje = (datos as { message?: unknown } | null)?.message
  if (Array.isArray(mensaje) && mensaje.length) return String(mensaje[0])
  if (typeof mensaje === 'string' && mensaje) return mensaje
  if (estado === 429) return 'Demasiados intentos. Espera un minuto y vuelve a probar.'
  if (estado >= 500) return 'Algo falló de nuestro lado. Inténtalo en unos minutos.'
  return 'No se pudo completar la acción.'
}

export const mensajeAmable = (e: unknown) =>
  e instanceof Error ? e.message : 'No se pudo completar la acción.'
