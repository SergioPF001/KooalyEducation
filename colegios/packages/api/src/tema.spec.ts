import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aplicarTemaInicial } from './tema-inicial'
import { guardarTema, sincronizarTemaEntrePestanas, urlConTema } from './tema'

function navegador(href: string, sistemaOscuro = false, bloqueado = false) {
  const valores = new Map<string, string>()
  const almacenamiento = {
    getItem: vi.fn((clave: string) => { if (bloqueado) throw new Error('Bloqueado'); return valores.get(clave) ?? null }),
    setItem: vi.fn((clave: string, valor: string) => { if (bloqueado) throw new Error('Bloqueado'); valores.set(clave, valor) }),
  }
  const replaceState = vi.fn()
  vi.stubGlobal('window', {
    location: new URL(href), localStorage: almacenamiento,
    history: { state: { idx: 1 }, replaceState },
    matchMedia: () => ({ matches: sistemaOscuro }),
  })
  return { valores, almacenamiento, replaceState }
}

beforeEach(() => document.documentElement.classList.remove('dark'))
afterEach(() => { document.documentElement.classList.remove('dark'); vi.unstubAllGlobals() })

describe('tema guardado en el navegador', () => {
  it.each(['light', 'dark'] as const)('restaura %s en login aunque el sistema tenga la preferencia contraria', tema => {
    const { valores } = navegador('http://localhost:5176/login', tema === 'light')
    valores.set('theme', tema)
    aplicarTemaInicial()
    expect(document.documentElement.classList.contains('dark')).toBe(tema === 'dark')
    expect(valores.get('theme')).toBe(tema)
  })
  it.each(['light', 'dark'] as const)('conserva %s al pasar de un portal al login central', tema => {
    navegador('http://localhost:5173/home')
    guardarTema(tema)
    const enlace = urlConTema('http://localhost:5176/login?desde=curso#formulario')
    expect(new URL(enlace).searchParams.get('kooaly_tema')).toBe(tema)
    const destino = navegador(enlace, tema !== 'dark')
    destino.valores.set('theme', tema === 'dark' ? 'light' : 'dark')
    aplicarTemaInicial()
    expect(destino.valores.get('theme')).toBe(tema)
    expect(document.documentElement.classList.contains('dark')).toBe(tema === 'dark')
    expect(destino.replaceState).toHaveBeenCalledWith({ idx: 1 }, '', 'http://localhost:5176/login?desde=curso#formulario')
  })
  it('mantiene el mismo origen sin añadir parámetros innecesarios', () => {
    navegador('https://colegio.test/admin/home')
    guardarTema('dark')
    expect(urlConTema('https://colegio.test/admin/login')).toBe('https://colegio.test/admin/login')
  })
  it('descarta valores de tema inválidos y respeta el guardado', () => {
    const { valores } = navegador('http://localhost:5176/login?kooaly_tema=otro', true)
    valores.set('theme', 'light')
    aplicarTemaInicial()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
  it('funciona aunque el navegador bloquee localStorage', () => {
    navegador('http://localhost:5176/login?kooaly_tema=light', true, true)
    expect(() => aplicarTemaInicial()).not.toThrow()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(() => guardarTema('dark')).not.toThrow()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
  it('aplica cambios de otras pestañas del mismo navegador sin volver a escribirlos', () => {
    const recibir = sincronizarTemaEntrePestanas()
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'light' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    recibir()
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
