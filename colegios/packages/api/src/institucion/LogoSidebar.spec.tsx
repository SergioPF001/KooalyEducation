import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../endpoints'
import { descargarArchivo } from '../archivos'
import { EVENTO_SINCRONIZACION } from '../tiempo-real'
import type { DatosInstitucionales } from '../tipos'
import { ProveedorInstitucion } from './ProveedorInstitucion'
import { LogoSidebar } from './LogoSidebar'
import { MarcaSidebar, urlMarcaSidebar } from './MarcaSidebar'

vi.mock('../endpoints', () => ({ api: { institucion: vi.fn() } }))
vi.mock('../archivos', () => ({ descargarArchivo: vi.fn() }))

const datos = (logoArchivoId: string | null, nombre = 'Colegio Prueba') =>
  ({ logoArchivoId, nombre, actualizadoEn: '2026-11-04T12:00:00Z' }) as DatosInstitucionales

function montar(marca = false) {
  render(<MemoryRouter><ProveedorInstitucion>{marca ? <MarcaSidebar /> : <LogoSidebar />}</ProveedorInstitucion></MemoryRouter>)
}
function avisar() {
  act(() => window.dispatchEvent(new CustomEvent(EVENTO_SINCRONIZACION, {
    detail: { tipos: ['institucion.actualizada'], temas: ['institucion'] },
  })))
}

beforeEach(() => {
  document.documentElement.classList.remove('dark')
  vi.mocked(api.institucion).mockReset()
  vi.mocked(descargarArchivo).mockReset()
  vi.mocked(descargarArchivo).mockResolvedValue(new Blob(['logo'], { type: 'image/png' }))
})

describe('logo compartido del sidebar', () => {
  it('usa el logo claro en blanco al activar modo oscuro sin una imagen propia', async () => {
    vi.mocked(api.institucion).mockResolvedValue(datos('claro-automatico'))
    montar()
    const imagen = await screen.findByRole('img', { name: 'Colegio Prueba' })
    const origen = imagen.getAttribute('src')
    expect(imagen.classList.contains('invert')).toBe(false)
    act(() => document.documentElement.classList.add('dark'))
    await waitFor(() => expect(imagen.classList.contains('invert')).toBe(true))
    expect(imagen.classList.contains('brightness-0')).toBe(true)
    expect(imagen.getAttribute('src')).toBe(origen)
    act(() => document.documentElement.classList.remove('dark'))
    await waitFor(() => expect(imagen.classList.contains('invert')).toBe(false))
  })
  it('sincroniza el logo oscuro independiente y restaura el blanco automático al quitarlo', async () => {
    vi.mocked(api.institucion).mockResolvedValue({
      ...datos('claro-independiente'), logoOscuroArchivoId: 'oscuro-inicial',
    })
    vi.mocked(descargarArchivo).mockImplementation(async id =>
      new Blob([id], { type: 'image/png' })
    )
    montar()
    const imagen = await screen.findByRole('img', { name: 'Colegio Prueba' })
    const claro = imagen.getAttribute('src')
    act(() => document.documentElement.classList.add('dark'))
    await waitFor(() => expect(imagen.getAttribute('src')).toBe('data:image/png;base64,b3NjdXJvLWluaWNpYWw='))
    expect(imagen.classList.contains('invert')).toBe(false)
    vi.mocked(api.institucion).mockResolvedValue({
      ...datos('claro-independiente'), logoOscuroArchivoId: 'oscuro-actualizado',
    })
    avisar()
    await waitFor(() => expect(screen.getByRole('img').getAttribute('src')).toBe('data:image/png;base64,b3NjdXJvLWFjdHVhbGl6YWRv'))
    vi.mocked(api.institucion).mockResolvedValue({
      ...datos('claro-independiente'), logoOscuroArchivoId: null,
    })
    avisar()
    await waitFor(() => expect(screen.getByRole('img').getAttribute('src')).toBe(claro))
    expect(screen.getByRole('img').classList.contains('invert')).toBe(true)
  })
  it('muestra el logo configurado y el nombre del colegio', async () => {
    vi.mocked(api.institucion).mockResolvedValue(datos('logo-inicial'))
    montar()
    const imagen = await screen.findByRole('img', { name: 'Colegio Prueba' })
    expect(imagen.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
    expect(descargarArchivo).toHaveBeenCalledWith('logo-inicial')
    expect(screen.getByRole('link').getAttribute('aria-label')).toBe('Colegio Prueba — Inicio')
  })
  it('reemplaza el logo al recibir un cambio institucional desde otro portal', async () => {
    vi.mocked(api.institucion).mockResolvedValue(datos('logo-antes'))
    montar()
    await screen.findByRole('img', { name: 'Colegio Prueba' })
    vi.mocked(api.institucion).mockResolvedValue(datos('logo-despues', 'Colegio Actualizado'))
    vi.mocked(descargarArchivo).mockResolvedValue(new Blob(['nuevo'], { type: 'image/png' }))
    avisar()
    const imagen = await screen.findByRole('img', { name: 'Colegio Actualizado' })
    await waitFor(() => expect(imagen.getAttribute('src')).toBe('data:image/png;base64,bnVldm8='))
    expect(descargarArchivo).toHaveBeenCalledWith('logo-despues')
  })
  it('vuelve al icono de Kooaly si administración elimina el logo', async () => {
    vi.mocked(api.institucion).mockResolvedValue(datos('logo-a-quitar'))
    montar()
    await screen.findByRole('img', { name: 'Colegio Prueba' })
    vi.mocked(api.institucion).mockResolvedValue(datos(null))
    avisar()
    const imagen = await screen.findByRole('img', { name: 'Kooaly' })
    expect(imagen.getAttribute('src')).toContain('kooaly-sidebar-icono-negro.png')
    expect(imagen.getAttribute('width')).toBe('44')
    expect(imagen.getAttribute('height')).toBe('44')
    act(() => document.documentElement.classList.add('dark'))
    await waitFor(() => expect(imagen.classList.contains('invert')).toBe(true))
    expect(imagen.getAttribute('src')).toContain('kooaly-sidebar-icono-negro.png')
  })
})

describe('marca horizontal compartida', () => {
  it('muestra los PNG de Kooaly Educación según el tema y sincroniza el SVG personalizado', async () => {
    vi.mocked(api.institucion).mockResolvedValue(datos(null))
    montar(true)
    const inicial = await screen.findByRole('img', { name: 'Kooaly Educación' })
    expect(inicial.getAttribute('src')).toBe(urlMarcaSidebar(null))
    expect(inicial.getAttribute('src')).toContain('kooaly-sidebar-horizontal-negro.png')
    act(() => document.documentElement.classList.add('dark'))
    await waitFor(() => expect(inicial.getAttribute('src')).toContain('kooaly-sidebar-horizontal-blanco.png'))
    expect(inicial.classList.contains('invert')).toBe(false)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><path d="M0 0h100v20H0z"/></svg>'
    vi.mocked(api.institucion).mockResolvedValue({ ...datos(null), marcaSidebarSvg: svg })
    avisar()
    const cambiado = await screen.findByRole('img', { name: 'Colegio Prueba' })
    expect(decodeURIComponent(cambiado.getAttribute('src')!.split(',')[1]!)).toBe(svg)
    expect(cambiado.style.filter).toBe('brightness(0) invert(1)')
    vi.mocked(api.institucion).mockResolvedValue({ ...datos(null), marcaSidebarSvg: null })
    avisar()
    const restaurado = await screen.findByRole('img', { name: 'Kooaly Educación' })
    expect(restaurado.getAttribute('src')).toContain('kooaly-sidebar-horizontal-blanco.png')
    expect(descargarArchivo).not.toHaveBeenCalled()
  })
})
