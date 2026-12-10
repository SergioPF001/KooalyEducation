import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { NotebookPen, UserRound } from 'lucide-react'
import { beforeEach, expect, it, vi } from 'vitest'
import { MenuCuentaPortal } from './MenuCuentaPortal'

const { salir } = vi.hoisted(() => ({ salir: vi.fn() }))
vi.mock('./sesion', () => ({ useSesion: () => ({ salir }) }))
vi.mock('./archivos', () => ({ useUrlAvatar: () => null }))

const cuenta = { nombreCompleto: 'Sofía Flores', email: 'sofia@colegio.example', avatar: null }
const opciones = [
  { to: '/perfil', texto: 'Mi perfil', icono: UserRound },
  { to: '/notas', texto: 'Mis notas', icono: NotebookPen },
]
let visible = true

beforeEach(() => {
  visible = true
  salir.mockReset()
  salir.mockResolvedValue(undefined)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
    x: 12, y: 700, left: 12, right: visible ? 212 : 12, top: 700, bottom: 736,
    width: visible ? 200 : 0, height: 36, toJSON() { return {} },
  }))
})

function Ruta() { return <output aria-label="Ruta">{useLocation().pathname}</output> }
function montar() {
  render(<MemoryRouter initialEntries={['/home']}><MenuCuentaPortal cuenta={cuenta} opciones={opciones} expandido /><button>Fuera</button><Ruta /></MemoryRouter>)
  return screen.getByRole('button', { name: 'Tu cuenta' })
}

it('abre solo por clic y navega a la opción elegida cerrando el menú', () => {
  const boton = montar()
  fireEvent.mouseEnter(boton)
  expect(screen.queryByRole('menu')).toBeNull()
  fireEvent.click(boton)
  const menu = screen.getByRole('menu', { name: 'Cuenta' })
  expect(within(menu).getByText(cuenta.nombreCompleto)).toBeTruthy()
  expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Mi perfil' }))
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Mi perfil' }))
  expect(screen.getByLabelText('Ruta').textContent).toBe('/perfil')
  expect(screen.queryByRole('menu')).toBeNull()
})

it('permite recorrer las opciones con teclado y devuelve el foco al cerrar con Escape', () => {
  const boton = montar()
  fireEvent.keyDown(boton, { key: 'ArrowUp' })
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Mis notas' }))
  fireEvent.keyDown(document.activeElement!, { key: 'Home' })
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Mi perfil' }))
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
  expect(document.activeElement).toBe(boton)
})

it('distingue los clics dentro y fuera del panel y mantiene el cierre real de sesión', () => {
  const boton = montar()
  fireEvent.click(boton)
  fireEvent.pointerDown(screen.getByText(cuenta.email))
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Fuera' }))
  expect(screen.queryByRole('menu')).toBeNull()
  fireEvent.click(boton)
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  expect(salir).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('menu')).toBeNull()
})

it('cierra el panel si el cambio de tamaño oculta el sidebar', () => {
  const boton = montar()
  fireEvent.click(boton)
  visible = false
  fireEvent(window, new Event('resize'))
  expect(screen.queryByRole('menu')).toBeNull()
})
