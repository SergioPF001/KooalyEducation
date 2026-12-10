import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alCambiarSesion,
  cerrarSesion,
  iniciarSesion,
  pedir,
  refrescar,
  type UsuarioSesion,
} from './cliente'
import { ErrorApi } from './errores'

const BASE = 'http://localhost:3000/api/v1'

const usuario: UsuarioSesion = {
  id: 'u-1',
  email: 'ana@colegio.pe',
  nombres: 'Ana',
  apellidos: 'Pérez',
  avatarUrl: null,
  roles: ['alumno'],
  debeCambiarContrasena: false,
  superAdmin: false,
}

const json = (cuerpo: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

const noAutorizado = () =>
  json({ codigo: 'NO_AUTORIZADO', mensaje: 'Token vencido', peticionId: null }, 401)

/** Las llamadas a `fetch` hacia una ruta de la API. */
const llamadasA = (ruta: string) =>
  fetchFalso.mock.calls.filter(([url]) => url === `${BASE}${ruta}`)

let fetchFalso: ReturnType<typeof vi.fn<typeof fetch>>
let avisos: (UsuarioSesion | null)[]
let soltarOyente: () => void

beforeEach(() => {
  fetchFalso = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchFalso)
  avisos = []
  soltarOyente = alCambiarSesion(u => avisos.push(u))
})

afterEach(() => {
  soltarOyente()
  vi.useRealTimers()
})

describe('pedir', () => {
  it('devuelve el JSON y manda la cookie de sesión', async () => {
    fetchFalso.mockResolvedValue(json({ cursos: 3 }))

    await expect(pedir('/cursos')).resolves.toEqual({ cursos: 3 })

    const [url, init] = fetchFalso.mock.calls[0]!
    expect(url).toBe(`${BASE}/cursos`)
    expect(init).toMatchObject({ method: 'GET', credentials: 'include', body: undefined })
    expect(init?.headers).not.toHaveProperty('Content-Type')
  })

  it('serializa el cuerpo y declara JSON solo cuando lo hay', async () => {
    fetchFalso.mockResolvedValue(json({ ok: true }))

    await pedir('/notas', { metodo: 'POST', cuerpo: { nota: 18 } })

    const [, init] = fetchFalso.mock.calls[0]!
    expect(init?.body).toBe('{"nota":18}')
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  it('devuelve undefined en un 204', async () => {
    fetchFalso.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(pedir('/borrar')).resolves.toBeUndefined()
  })

  it('devuelve null cuando un 200 llega sin cuerpo (un controlador que resuelve null)', async () => {
    fetchFalso.mockResolvedValue(new Response('', { status: 200 }))
    await expect(pedir('/entrega')).resolves.toBeNull()
  })

  it('un 200 con HTML es un error legible del servidor, no un SyntaxError', async () => {
    fetchFalso.mockResolvedValue(
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'x-request-id': 'req-9' },
      }),
    )

    const error = await pedir('/cursos').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ErrorApi)
    expect(error).toMatchObject({ codigo: 'ERROR_INTERNO', estado: 200, peticionId: 'req-9' })
  })

  it('conserva código, estado y peticionId del error del backend', async () => {
    fetchFalso.mockResolvedValue(
      json({ codigo: 'NO_ENCONTRADO', mensaje: 'El curso no existe', peticionId: 'p-1' }, 404),
    )

    await expect(pedir('/cursos/x')).rejects.toMatchObject({
      name: 'ErrorApi',
      codigo: 'NO_ENCONTRADO',
      estado: 404,
      message: 'El curso no existe',
      peticionId: 'p-1',
    })
  })

  it('un 502 con la página HTML del proxy se vuelve ERROR_INTERNO con el id de la cabecera', async () => {
    fetchFalso.mockResolvedValue(
      new Response('<h1>Bad Gateway</h1>', { status: 502, headers: { 'x-request-id': 'gw-7' } }),
    )

    await expect(pedir('/cursos')).rejects.toMatchObject({
      codigo: 'ERROR_INTERNO',
      estado: 502,
      peticionId: 'gw-7',
    })
  })

  it('un 4xx sin JSON (p. ej. 413 del proxy) no revienta al leer el error', async () => {
    fetchFalso.mockResolvedValue(new Response('Request Entity Too Large', { status: 413 }))
    await expect(pedir('/archivos', { metodo: 'POST', cuerpo: {} })).rejects.toMatchObject({
      codigo: 'CONFLICTO',
      estado: 413,
    })
  })

  it('sin red lanza SIN_CONEXION con estado 0', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(pedir('/cursos')).rejects.toMatchObject({ codigo: 'SIN_CONEXION', estado: 0 })
  })

  it('una petición abortada sigue siendo un aborto, no una falta de red', async () => {
    fetchFalso.mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    await expect(pedir('/cursos')).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('renovación de la sesión ante un 401', () => {
  it('renueva una vez, avisa a la app y repite la petición', async () => {
    let intentos = 0
    fetchFalso.mockImplementation(async url => {
      if (url === `${BASE}/auth/refrescar`) return json({ usuario })
      return ++intentos === 1 ? noAutorizado() : json({ cursos: 1 })
    })

    await expect(pedir('/cursos')).resolves.toEqual({ cursos: 1 })
    expect(llamadasA('/auth/refrescar')).toHaveLength(1)
    expect(llamadasA('/cursos')).toHaveLength(2)
    expect(avisos).toEqual([usuario])
  })

  it('si no se puede renovar, cierra la sesión local y lanza el 401', async () => {
    fetchFalso.mockImplementation(async url =>
      url === `${BASE}/auth/refrescar` ? new Response(null, { status: 401 }) : noAutorizado(),
    )

    await expect(pedir('/cursos')).rejects.toMatchObject({ codigo: 'NO_AUTORIZADO', estado: 401 })
    expect(avisos).toEqual([null])
  })

  it('cinco 401 a la vez piden un solo refresco (el backend revoca si ve el token rotado)', async () => {
    const vistas = new Map<string, number>()
    fetchFalso.mockImplementation(async url => {
      if (url === `${BASE}/auth/refrescar`) {
        /* Lento a propósito: los cinco 401 llegan mientras está en vuelo. */
        await new Promise(r => setTimeout(r, 5))
        return json({ usuario })
      }
      const n = (vistas.get(String(url)) ?? 0) + 1
      vistas.set(String(url), n)
      return n === 1 ? noAutorizado() : json({ ok: url })
    })

    const rutas = ['/a', '/b', '/c', '/d', '/e']
    const resultados = await Promise.all(rutas.map(r => pedir(r)))

    expect(resultados).toHaveLength(5)
    expect(llamadasA('/auth/refrescar')).toHaveLength(1)
  })

  it('con sinReintento no intenta renovar', async () => {
    fetchFalso.mockResolvedValue(noAutorizado())

    await expect(pedir('/auth/yo', { sinReintento: true })).rejects.toMatchObject({ estado: 401 })
    expect(llamadasA('/auth/refrescar')).toHaveLength(0)
  })

  it('refrescar devuelve null sin red en vez de lanzar', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(refrescar()).resolves.toBeNull()
  })

  it('refrescar devuelve null si el servidor responde algo que no es JSON', async () => {
    fetchFalso.mockResolvedValue(new Response('<html>', { status: 200 }))
    await expect(refrescar()).resolves.toBeNull()
  })
})

describe('límite de peticiones (429)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  it('una lectura espera lo que pide Retry-After y reintenta una vez', async () => {
    fetchFalso
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '1' } }))
      .mockResolvedValueOnce(json({ ok: true }))

    const promesa = pedir('/horario')
    await vi.advanceTimersByTimeAsync(999)
    expect(fetchFalso).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)

    await expect(promesa).resolves.toEqual({ ok: true })
    expect(fetchFalso).toHaveBeenCalledTimes(2)
  })

  it('no espera más de 5 s aunque el servidor pida un minuto', async () => {
    fetchFalso
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '60' } }))
      .mockResolvedValueOnce(json({ ok: true }))

    const promesa = pedir('/horario')
    await vi.advanceTimersByTimeAsync(5000)

    await expect(promesa).resolves.toEqual({ ok: true })
  })

  it('un Retry-After ilegible espera 2 s', async () => {
    fetchFalso
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': 'pronto' } }))
      .mockResolvedValueOnce(json({ ok: true }))

    const promesa = pedir('/horario')
    await vi.advanceTimersByTimeAsync(2000)

    await expect(promesa).resolves.toEqual({ ok: true })
  })

  it('una escritura no se repite sola', async () => {
    fetchFalso.mockResolvedValue(
      json({ codigo: 'REGLA_VIOLADA', mensaje: 'Demasiadas peticiones', peticionId: null }, 429),
    )

    await expect(pedir('/notas', { metodo: 'POST', cuerpo: {} })).rejects.toMatchObject({ estado: 429 })
    expect(fetchFalso).toHaveBeenCalledTimes(1)
  })

  it('si la pantalla se desmonta mientras espera, no reintenta', async () => {
    fetchFalso.mockResolvedValue(new Response(null, { status: 429, headers: { 'Retry-After': '3' } }))
    const control = new AbortController()

    const promesa = pedir('/horario', { senal: control.signal }).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(10)
    control.abort()
    await vi.advanceTimersByTimeAsync(5000)

    await expect(promesa).resolves.toMatchObject({ estado: 429 })
    expect(fetchFalso).toHaveBeenCalledTimes(1)
  })
})

describe('inicio y cierre de sesión', () => {
  /** El servidor con la protección anti-bots apagada: el desafío no lleva nada. */
  const sinDesafio = (acceso: () => Response) =>
    fetchFalso.mockImplementation(async url =>
      url === `${BASE}/auth/desafio` ? json({ activo: false }) : acceso(),
    )

  it('con MFA devuelve el desafío sin abrir la sesión todavía', async () => {
    sinDesafio(() => json({ requiereMfa: true, desafioId: 'd-1' }))

    await expect(iniciarSesion('a@b.pe', 'clave')).resolves.toEqual({ requiereMfa: true, desafioId: 'd-1' })
    expect(avisos).toEqual([])
  })

  it('sin MFA devuelve el usuario y avisa a la app', async () => {
    sinDesafio(() => json({ usuario }))

    await expect(iniciarSesion('a@b.pe', 'clave')).resolves.toEqual(usuario)
    expect(avisos).toEqual([usuario])
  })

  it('una contraseña mala no dispara el refresco', async () => {
    sinDesafio(() =>
      json({ codigo: 'NO_AUTORIZADO', mensaje: 'Credenciales inválidas', peticionId: null }, 401),
    )

    await expect(iniciarSesion('a@b.pe', 'mala')).rejects.toMatchObject({ codigo: 'NO_AUTORIZADO' })
    expect(llamadasA('/auth/iniciar-sesion')).toHaveLength(1)
    expect(llamadasA('/auth/refrescar')).toHaveLength(0)
  })

  it('manda la prueba de trabajo resuelta y el servidor la puede verificar', async () => {
    const sal = `abc123?expira=${Math.floor(Date.now() / 1000) + 600}`
    const desafio = createHash('sha256').update(sal + 777).digest('hex')
    fetchFalso.mockImplementation(async url =>
      url === `${BASE}/auth/desafio`
        ? json({ algoritmo: 'SHA-256', desafio, maximo: 1000, sal, firma: 'firma-del-servidor' })
        : json({ usuario }),
    )

    await iniciarSesion('a@b.pe', 'clave')

    const cuerpo = JSON.parse(String(llamadasA('/auth/iniciar-sesion')[0]![1]!.body)) as { desafio: string }
    expect(JSON.parse(atob(cuerpo.desafio))).toEqual({ desafio, numero: 777, sal, firma: 'firma-del-servidor' })
  })

  it('si el desafío venció, pide otro y reintenta una sola vez', async () => {
    let intentos = 0
    fetchFalso.mockImplementation(async url => {
      if (url === `${BASE}/auth/desafio`) return json({ activo: false })
      return ++intentos === 1
        ? json({ codigo: 'DATOS_INVALIDOS', mensaje: 'venció', peticionId: null, detalles: { campo: 'desafio' } }, 400)
        : json({ usuario })
    })

    await expect(iniciarSesion('a@b.pe', 'clave')).resolves.toEqual(usuario)
    expect(llamadasA('/auth/iniciar-sesion')).toHaveLength(2)
  })

  it('no reintenta en bucle si el desafío vuelve a fallar', async () => {
    fetchFalso.mockImplementation(async url =>
      url === `${BASE}/auth/desafio`
        ? json({ activo: false })
        : json({ codigo: 'DATOS_INVALIDOS', mensaje: 'no', peticionId: null, detalles: { campo: 'desafio' } }, 400),
    )

    await expect(iniciarSesion('a@b.pe', 'clave')).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' })
    expect(llamadasA('/auth/iniciar-sesion')).toHaveLength(2)
  })

  it('cerrar sesión sin red igual cierra la sesión local', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(cerrarSesion()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' })
    expect(avisos).toEqual([null])
  })
})
