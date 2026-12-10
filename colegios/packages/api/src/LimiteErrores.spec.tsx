import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { alReportarFallo, recargarPorVersionNueva } from './fallos'
import { LimiteErrores, LimiteRuta } from './LimiteErrores'

vi.mock('./fallos', async original => ({
  ...(await original<typeof import('./fallos')>()),
  recargarPorVersionNueva: vi.fn(() => false),
}))

function Rompe({ con = new TypeError("Cannot read properties of undefined (reading 'map')") }: { con?: unknown }): never {
  throw con
}

let reportados: unknown[]
let soltar: () => void

beforeEach(() => {
  /* React avisa por consola de cada error atrapado; acá es lo esperado. */
  vi.spyOn(console, 'error').mockImplementation(() => {})
  reportados = []
  soltar = alReportarFallo(e => reportados.push(e))
  vi.mocked(recargarPorVersionNueva).mockReturnValue(false)
})

afterEach(() => soltar())

describe('LimiteErrores', () => {
  it('sin fallos no se nota', () => {
    render(
      <LimiteErrores>
        <p>Mis cursos</p>
      </LimiteErrores>,
    )
    expect(screen.getByText('Mis cursos')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('cambia la parte rota por un aviso en vez de dejar la pestaña en blanco, y lo reporta', () => {
    render(
      <LimiteErrores>
        <Rompe />
      </LimiteErrores>,
    )

    expect(screen.getByRole('alert').textContent).toContain('Algo salió mal')
    expect(reportados).toHaveLength(1)
    expect(reportados[0]).toBeInstanceOf(TypeError)
  })

  it('«Volver a intentar» vuelve a montar a los hijos', () => {
    /* Una bandera y no un contador: React ya reintenta el render una vez por
       su cuenta antes de rendirse, y un «falla la primera vez» se curaría solo. */
    let roto = true
    function FallaMientrasEsteRoto() {
      if (roto) throw new Error('todavía roto')
      return <p>Ya cargó</p>
    }
    render(
      <LimiteErrores>
        <FallaMientrasEsteRoto />
      </LimiteErrores>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()

    roto = false
    fireEvent.click(screen.getByRole('button', { name: 'Volver a intentar' }))

    expect(screen.getByText('Ya cargó')).toBeTruthy()
  })

  it('se rearma solo cuando cambia la clave de reinicio', () => {
    const { rerender } = render(
      <LimiteErrores reinicio="/notas">
        <Rompe />
      </LimiteErrores>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()

    rerender(
      <LimiteErrores reinicio="/horario">
        <p>Horario</p>
      </LimiteErrores>,
    )

    expect(screen.getByText('Horario')).toBeTruthy()
  })

  it.each([null, undefined, 'un texto', 404])('atrapa también lo que no es Error (%s)', valor => {
    render(
      <LimiteErrores>
        <Rompe con={valor} />
      </LimiteErrores>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  describe('versión nueva publicada (paquete que ya no existe)', () => {
    const fueraDeVersion = new TypeError('Failed to fetch dynamically imported module: /assets/Notas-1a2b.js')

    it('recarga en silencio sin registrarlo como error', () => {
      vi.mocked(recargarPorVersionNueva).mockReturnValue(true)

      render(
        <LimiteErrores>
          <Rompe con={fueraDeVersion} />
        </LimiteErrores>,
      )

      expect(recargarPorVersionNueva).toHaveBeenCalled()
      expect(reportados).toEqual([])
    })

    it('si ya recargó hace poco, explica que hay versión nueva y ofrece solo recargar', () => {
      render(
        <LimiteErrores>
          <Rompe con={fueraDeVersion} />
        </LimiteErrores>,
      )

      expect(screen.getByRole('alert').textContent).toContain('Hay una versión nueva')
      expect(screen.queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Recargar página' })).toBeTruthy()
      expect(reportados).toHaveLength(1)
    })
  })
})

describe('LimiteRuta', () => {
  it('navegar a otra página sale del aviso: el menú sigue sirviendo', () => {
    render(
      <MemoryRouter initialEntries={['/rota']}>
        <Link to="/horario">Ir al horario</Link>
        <LimiteRuta>
          <Routes>
            <Route path="/rota" element={<Rompe />} />
            <Route path="/horario" element={<p>Horario</p>} />
          </Routes>
        </LimiteRuta>
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()

    fireEvent.click(screen.getByText('Ir al horario'))

    expect(screen.getByText('Horario')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
