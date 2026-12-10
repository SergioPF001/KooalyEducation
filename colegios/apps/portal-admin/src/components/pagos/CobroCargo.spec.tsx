import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AlumnoReporte } from '../../data/reportes'
import CobroCargo from './CobroCargo'

const { asignarCargo, asignarCargoATodos } = vi.hoisted(() => ({
  asignarCargo: vi.fn(),
  asignarCargoATodos: vi.fn(),
}))

vi.mock('../../datos', () => ({
  useAccionesPagos: () => ({ asignarCargo, asignarCargoATodos }),
  useCatalogoTesoreria: () => ({ conceptos: [
    { id: 'pension', nombre: 'Pensión', montoBase: 380 },
  ] }),
}))

vi.mock('@kooaly/api', () => ({
  mensajeAmable: (error: Error) => error.message,
  SelectorFecha: ({ valor, onCambio, etiqueta }: { valor: string; onCambio: (valor: string) => void; etiqueta: string }) => (
    <input aria-label={etiqueta} value={valor} onChange={e => onCambio(e.target.value)} />
  ),
}))

const alumno = { matriculaId: 'matricula-1', nombre: 'Alumno de prueba' } as AlumnoReporte

function completar() {
  fireEvent.change(screen.getByLabelText('Concepto del cargo'), { target: { value: '  Excursión al museo  ' } })
  fireEvent.change(screen.getByLabelText('Importe del cargo'), { target: { value: '45.50' } })
  fireEvent.change(screen.getByLabelText('Fecha límite de pago'), { target: { value: '2026-12-15' } })
}

beforeEach(() => {
  vi.clearAllMocks()
  asignarCargo.mockResolvedValue({ id: 'cargo-1' })
  asignarCargoATodos.mockResolvedValue({ asignados: 2, omitidos: 1 })
})

describe('asignación de cargos escritos a mano', () => {
  it('acepta un concepto que no existe en el catálogo con su importe y fecha', async () => {
    const onAsignado = vi.fn()
    render(<CobroCargo alumno={alumno} onAsignado={onAsignado} />)
    completar()
    fireEvent.click(screen.getByRole('button', { name: 'Dejar pendiente' }))
    await waitFor(() => expect(onAsignado).toHaveBeenCalledOnce())
    expect(asignarCargo).toHaveBeenCalledWith({
      matriculaId: 'matricula-1', conceptoManual: 'Excursión al museo', monto: 45.5, venceEn: '2026-12-15',
    })
    expect(screen.getByText(/quedó pendiente en la cuenta/)).toBeTruthy()
    expect(screen.getByLabelText('Concepto del cargo')).toHaveProperty('value', '')
  })

  it('conserva el identificador al seleccionar un concepto del catálogo', async () => {
    render(<CobroCargo alumno={alumno} onAsignado={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Concepto del catálogo' }))
    fireEvent.click(screen.getByRole('option', { name: 'Pensión · S/ 380' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dejar pendiente' }))
    await waitFor(() => expect(asignarCargo).toHaveBeenCalledOnce())
    expect(asignarCargo).toHaveBeenCalledWith(expect.objectContaining({ conceptoId: 'pension', monto: 380 }))
    expect(asignarCargo.mock.calls[0][0]).not.toHaveProperty('conceptoManual')
  })

  it('no asigna cargos manuales masivos hasta confirmar y mantiene los omitidos', async () => {
    render(<CobroCargo alumno={null} onAsignado={vi.fn()} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Todos los alumnos' }))
    completar()
    fireEvent.click(screen.getByRole('button', { name: 'Cargar a todos' }))
    expect(asignarCargoATodos).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, cargar a todos' }))
    await screen.findByText(/quedó pendiente para 2 alumnos; 1 ya lo tenía/)
    expect(asignarCargoATodos).toHaveBeenCalledWith({
      conceptoManual: 'Excursión al museo', monto: 45.5, venceEn: '2026-12-15',
    })
  })

  it('conserva los campos para corregir o reintentar si falla el servidor', async () => {
    asignarCargo.mockRejectedValueOnce(new Error('No se pudo guardar el cargo.'))
    const onAsignado = vi.fn()
    render(<CobroCargo alumno={alumno} onAsignado={onAsignado} />)
    completar()
    fireEvent.click(screen.getByRole('button', { name: 'Dejar pendiente' }))
    await screen.findByText('No se pudo guardar el cargo.')
    expect(onAsignado).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Concepto del cargo')).toHaveProperty('value', '  Excursión al museo  ')
    fireEvent.click(screen.getByRole('button', { name: 'Dejar pendiente' }))
    await waitFor(() => expect(onAsignado).toHaveBeenCalledOnce())
  })
})
