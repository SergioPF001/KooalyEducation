import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { destinoTrasAcceso, esAccesoCentral, urlDeAcceso } from './portales'
import { urlConTema } from './tema'

function ubicacion(href: string) {
  vi.stubGlobal('window', { location: new URL(href) })
}
beforeEach(() => document.documentElement.classList.remove('dark'))
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); document.documentElement.classList.remove('dark') })

describe('acceso único', () => {
  it('envía todos los portales al mismo acceso conservando la ruta solicitada', () => {
    const desde = 'http://localhost:5173/actividades/123?ver=entrega'
    const acceso = new URL(urlDeAcceso('/login', desde))
    expect(acceso.origin + acceso.pathname).toBe('http://localhost:5176/login')
    expect(acceso.searchParams.get('desde')).toBe(desde)
    expect(urlDeAcceso('/recuperar')).toBe(urlConTema('http://localhost:5176/recuperar'))
  })
  it.each([[5173, false], [5174, false], [5175, false], [5176, true]])('solo muestra el formulario en el puerto central %i', (puerto, central) => {
    ubicacion(`http://localhost:${puerto}/login`)
    expect(esAccesoCentral()).toBe(central)
  })
  it.each([['alumno', 5173], ['apoderado', 5174], ['docente', 5175], ['admin', 5176]])('dirige %s al portal correcto', (rol, puerto) => {
    ubicacion('http://localhost:5176/login')
    expect(destinoTrasAcceso([rol as string])).toBe(urlConTema(`http://localhost:${puerto}/home`))
  })
  it('conserva enlaces internos y rechaza retornos externos o de otro rol', () => {
    const interno = 'http://localhost:5173/actividades/123?ver=entrega'
    for (const [desde, esperado] of [[interno, interno], ['https://otro.test/', 'http://localhost:5173/home'], ['http://localhost:5176/cuentas', 'http://localhost:5173/home'], ['http://localhost:5173/login', 'http://localhost:5173/home']] as const) {
      ubicacion(`http://localhost:5176/login?desde=${encodeURIComponent(desde)}`)
      expect(destinoTrasAcceso(['alumno'])).toBe(urlConTema(esperado))
    }
  })
  it('prioriza administración en cuentas con varios roles', () => {
    ubicacion('http://localhost:5176/login')
    expect(destinoTrasAcceso(['docente', 'admin'])).toBe('http://localhost:5176/home')
  })
  it.each(['light', 'dark'] as const)('lleva el tema %s al cerrar sesión y al volver al portal tras el acceso', tema => {
    ubicacion('http://localhost:5173/home')
    document.documentElement.classList.toggle('dark', tema === 'dark')
    const login = new URL(urlDeAcceso('/login', window.location.href))
    expect(login.searchParams.get('kooaly_tema')).toBe(tema)
    ubicacion(login.href)
    const regreso = new URL(destinoTrasAcceso(['alumno'])!)
    expect(regreso.origin + regreso.pathname).toBe('http://localhost:5173/home')
    expect(regreso.searchParams.get('kooaly_tema')).toBe(tema)
  })
  it('resuelve acceso, recuperación y portales bajo el proxy de red', () => {
    vi.stubEnv('MODE', 'network')
    ubicacion('http://colegio.test/admin/login')
    expect(esAccesoCentral()).toBe(true)
    expect(urlDeAcceso()).toBe('http://colegio.test/admin/login')
    expect(urlDeAcceso('/recuperar')).toBe('http://colegio.test/admin/recuperar')
    expect(destinoTrasAcceso(['docente'])).toBe('http://colegio.test/profesor/home')
  })
})
