import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCatalogoTesoreria, usePanelTesoreria } from '../../datos'
import { useSeccionesTesoreria } from './secciones'

vi.mock('../../datos', () => ({ usePanelTesoreria: vi.fn(), useCatalogoTesoreria: vi.fn() }))

beforeEach(() => {
  vi.mocked(usePanelTesoreria).mockReturnValue({
    recientes: [], pendientes: [], vencidos: [], comprobantes: [], conceptos: [], medios: [], becas: [], recaudacion: [],
    cargando: false, refrescando: false, error: null, recargar: vi.fn(),
  })
  vi.mocked(useCatalogoTesoreria).mockReturnValue({
    conceptos: [], medios: [], cargando: false, refrescando: false, error: null, recargar: vi.fn(),
  })
})

describe('datos incompletos en el panel de pagos', () => {
  it('no interrumpe toda la página si falta el contador de un medio de pago', () => {
    const panel = vi.mocked(usePanelTesoreria).getMockImplementation()!()
    vi.mocked(usePanelTesoreria).mockReturnValue({ ...panel, medios: [{ id: 'efectivo', nombre: 'Efectivo', recaudado: 380 }] as ReturnType<typeof usePanelTesoreria>['medios'] })
    const { result } = renderHook(() => useSeccionesTesoreria())
    expect(result.current.secciones.find(s => s.id === 'medios')!.filas[0]).toMatchObject({ operaciones: '—', monto: 'S/ 380' })
  })
  it('distingue el importe ausente de un concepto del precio cero', () => {
    const catalogo = vi.mocked(useCatalogoTesoreria).getMockImplementation()!()
    vi.mocked(useCatalogoTesoreria).mockReturnValue({ ...catalogo, conceptos: [
      { id: 'sin-importe', nombre: 'Matrícula', periodicidad: 'anual' },
      { id: 'gratuito', nombre: 'Taller', periodicidad: 'unica', montoBase: 0 },
    ] as ReturnType<typeof useCatalogoTesoreria>['conceptos'] })
    const { result } = renderHook(() => useSeccionesTesoreria())
    const filas = result.current.secciones.find(s => s.id === 'conceptos')!.filas
    expect(filas[0].montoVigente).toBe('—')
    expect(filas[1].montoVigente).toBe('S/ 0')
  })
  it('conserva las operaciones y los importes disponibles, incluidos los ceros', () => {
    const panel = vi.mocked(usePanelTesoreria).getMockImplementation()!()
    vi.mocked(usePanelTesoreria).mockReturnValue({ ...panel, medios: [
      { id: 'efectivo', nombre: 'Efectivo', cuantos: 2, recaudado: 3040 },
      { id: 'transferencia', nombre: 'Transferencia', cuantos: 0, recaudado: 0 },
    ] })
    const { result } = renderHook(() => useSeccionesTesoreria())
    expect(result.current.secciones.find(s => s.id === 'medios')!.filas).toMatchObject([
      { operaciones: '2', monto: 'S/ 3,040', participacion: 100 },
      { operaciones: '0', monto: 'S/ 0', participacion: 0 },
    ])
  })
})
