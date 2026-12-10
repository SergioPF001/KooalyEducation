import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alReportarFallo,
  esFalloDeCarga,
  recargarPorVersionNueva,
  reportarFallo,
  vigilarFallosGlobales,
} from './fallos'

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  sessionStorage.clear()
})

describe('reportarFallo', () => {
  it('llega a la consola y a cada oyente con su contexto', () => {
    const oyente = vi.fn()
    const soltar = alReportarFallo(oyente)
    const error = new TypeError('x is undefined')

    reportarFallo(error, 'consulta')

    expect(console.error).toHaveBeenCalledWith('[kooaly] consulta', error)
    expect(oyente).toHaveBeenCalledWith(error, 'consulta')
    soltar()
  })

  it('un oyente que lanza no rompe a quien reporta ni a los demás', () => {
    const roto = alReportarFallo(() => {
      throw new Error('el monitoreo se cayó')
    })
    const sano = vi.fn()
    const soltarSano = alReportarFallo(sano)

    expect(() => reportarFallo(new Error('original'), 'x')).not.toThrow()
    expect(sano).toHaveBeenCalledTimes(1)
    roto()
    soltarSano()
  })

  it('al soltar el oyente deja de recibir', () => {
    const oyente = vi.fn()
    alReportarFallo(oyente)()

    reportarFallo(new Error('x'), 'x')

    expect(oyente).not.toHaveBeenCalled()
  })
})

describe('esFalloDeCarga', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x/assets/Notas-abc123.js', // Chrome
    'error loading dynamically imported module: https://x/assets/Notas.js', // Firefox
    'Importing a module script failed.', // Safari
    'Unable to preload CSS for /assets/Notas.css', // Vite
  ])('reconoce «%s»', mensaje => {
    expect(esFalloDeCarga(new TypeError(mensaje))).toBe(true)
  })

  it.each([new TypeError("Cannot read properties of undefined (reading 'map')"), new Error('Network')])(
    'no confunde un error común (%s) con una versión nueva',
    error => {
      expect(esFalloDeCarga(error)).toBe(false)
    },
  )

  it.each([null, undefined, 42, { message: 'Failed to fetch dynamically imported module' }])(
    'tolera valores que no son Error (%s)',
    valor => {
      expect(() => esFalloDeCarga(valor)).not.toThrow()
    },
  )
})

describe('recargarPorVersionNueva', () => {
  afterEach(() => vi.useRealTimers())

  it('recarga la primera vez', () => {
    const recargar = vi.fn()
    expect(recargarPorVersionNueva(recargar)).toBe(true)
    expect(recargar).toHaveBeenCalledTimes(1)
  })

  it('no vuelve a recargar dentro del mismo minuto: evita el bucle si el servidor está caído', () => {
    const recargar = vi.fn()
    recargarPorVersionNueva(recargar)

    expect(recargarPorVersionNueva(recargar)).toBe(false)
    expect(recargar).toHaveBeenCalledTimes(1)
  })

  it('pasado el minuto vuelve a permitirlo (otro despliegue más tarde)', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-20T10:00:00Z'))
    const recargar = vi.fn()
    recargarPorVersionNueva(recargar)

    vi.setSystemTime(new Date('2026-10-20T10:01:01Z'))

    expect(recargarPorVersionNueva(recargar)).toBe(true)
    expect(recargar).toHaveBeenCalledTimes(2)
  })

  it('sin sessionStorage (modo privado estricto) no recarga a ciegas', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denegado', 'SecurityError')
    })
    const recargar = vi.fn()

    expect(recargarPorVersionNueva(recargar)).toBe(false)
    expect(recargar).not.toHaveBeenCalled()
  })
})

describe('vigilarFallosGlobales', () => {
  let soltar: () => void
  let oyente: ReturnType<typeof vi.fn<(error: unknown, contexto: string) => void>>
  let soltarOyente: () => void

  beforeEach(() => {
    oyente = vi.fn<(error: unknown, contexto: string) => void>()
    soltarOyente = alReportarFallo(oyente)
    soltar = vigilarFallosGlobales()
  })

  afterEach(() => {
    soltar()
    soltarOyente()
  })

  const rechazo = (reason: unknown) => Object.assign(new Event('unhandledrejection'), { reason })

  it('reporta una promesa rechazada que nadie esperó', () => {
    const error = new Error('se olvidó el catch')
    window.dispatchEvent(rechazo(error))
    expect(oyente).toHaveBeenCalledWith(error, 'promesa sin manejar')
  })

  it('no reporta abortos: son navegación normal', () => {
    window.dispatchEvent(rechazo(new DOMException('Aborted', 'AbortError')))
    expect(oyente).not.toHaveBeenCalled()
  })

  it('si ya recargó hace poco, deja pasar el fallo de precarga al límite de errores', () => {
    sessionStorage.setItem('kooaly:recarga-por-version', String(Date.now()))
    const evento = new Event('vite:preloadError', { cancelable: true })

    window.dispatchEvent(evento)

    expect(evento.defaultPrevented).toBe(false)
  })

  it('al soltar deja de escuchar', () => {
    soltar()
    window.dispatchEvent(rechazo(new Error('tarde')))
    expect(oyente).not.toHaveBeenCalled()
  })
})
