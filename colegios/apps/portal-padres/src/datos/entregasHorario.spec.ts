import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useEntregasHorarioDe } from './index'

const { cursos, actividades } = vi.hoisted(() => ({ cursos: vi.fn(), actividades: vi.fn() }))
vi.mock('@kooaly/api', async importar => {
  const original = await importar<typeof import('@kooaly/api')>()
  return { ...original, api: { ...original.api, cursosDeAlumno: cursos, resumenDeActividades: actividades } }
})
const curso = { id: 'curso-a', curso: 'Álgebra', docente: 'Lucía Ramírez' }
beforeEach(() => {
  cursos.mockReset().mockResolvedValue([curso])
  actividades.mockReset().mockResolvedValue([
    { id: 'publicada', titulo: 'Práctica', publicadaEn: '2026-12-01T08:00:00Z', cierraEn: '2026-12-08T20:00:00Z', tipo: 'tarea_calificada' },
    { id: 'borrador', titulo: 'Borrador', publicadaEn: null, cierraEn: '2026-12-09T20:00:00Z', tipo: 'tarea_libre' },
  ])
})

it('consulta solo los cursos del hijo activo y conserva la fecha y el acceso de las tareas publicadas', async () => {
  const { result } = renderHook(() => useEntregasHorarioDe('hijo-a'))
  await waitFor(() => expect(result.current.cargando).toBe(false))
  expect(cursos).toHaveBeenCalledWith('hijo-a', expect.any(AbortSignal))
  expect(actividades).toHaveBeenCalledWith('curso-a', expect.any(AbortSignal))
  expect(result.current.entregas).toEqual([{ id: 'publicada', titulo: 'Práctica', curso: 'Álgebra', docente: 'Lucía Ramírez', vence: '2026-12-08T20:00:00Z', ruta: '/clases/curso-a', tipo: 'Tarea' }])
})

it('no muestra las entregas anteriores durante un cambio de hijo ni consulta sin selección', async () => {
  let completar: (valor: (typeof curso)[]) => void = () => {}
  const siguiente = new Promise<(typeof curso)[]>(resolver => { completar = resolver })
  const { result, rerender } = renderHook(({ id }) => useEntregasHorarioDe(id), { initialProps: { id: 'hijo-a' as string | null } })
  await waitFor(() => expect(result.current.entregas).toHaveLength(1))
  cursos.mockReturnValueOnce(siguiente)
  rerender({ id: 'hijo-b' })
  expect(result.current.cargando).toBe(true)
  expect(result.current.entregas).toEqual([])
  await act(async () => { completar([]); await siguiente })
  await waitFor(() => expect(result.current.cargando).toBe(false))
  const llamadas = cursos.mock.calls.length
  rerender({ id: null })
  await waitFor(() => expect(result.current.cargando).toBe(false))
  expect(result.current.entregas).toEqual([])
  expect(cursos.mock.calls).toHaveLength(llamadas)
})
