import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAccion, useConsulta } from './consulta'
import { ErrorApi } from './errores'
import { alReportarFallo } from './fallos'
import { EVENTO_SINCRONIZACION, type TemaSincronizacion } from './tiempo-real'

/** Una promesa que se resuelve desde la prueba, para fijar el orden. */
function diferida<T>() {
  let resolver!: (v: T) => void
  let rechazar!: (e: unknown) => void
  const promesa = new Promise<T>((res, rej) => {
    resolver = res
    rechazar = rej
  })
  return { promesa, resolver, rechazar }
}

const avisar = (temas?: TemaSincronizacion[]) =>
  act(() => {
    window.dispatchEvent(
      new CustomEvent(EVENTO_SINCRONIZACION, { detail: temas ? { tipos: [], temas } : undefined }),
    )
  })

let reportados: unknown[]
let soltar: () => void

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  reportados = []
  soltar = alReportarFallo(e => reportados.push(e))
})

afterEach(() => soltar())

describe('useConsulta', () => {
  it('arranca cargando y termina con los datos', async () => {
    const { result } = renderHook(() => useConsulta(async () => ['Matemática'], []))

    expect(result.current).toMatchObject({ cargando: true, datos: null, error: null })
    await waitFor(() => expect(result.current.cargando).toBe(false))
    expect(result.current).toMatchObject({ datos: ['Matemática'], error: null, refrescando: false })
  })

  it('un ErrorApi llega tal cual y apaga el esqueleto (no se queda cargando para siempre)', async () => {
    const error = new ErrorApi({ codigo: 'SIN_PERMISO', mensaje: 'No', peticionId: null }, 403)
    const { result } = renderHook(() => useConsulta(() => Promise.reject(error), []))

    await waitFor(() => expect(result.current.cargando).toBe(false))
    expect(result.current.error).toBe(error)
    expect(reportados).toEqual([])
  })

  it('un error de programación se reporta en vez de esconderse como «sin conexión»', async () => {
    const bug = new TypeError("Cannot read properties of undefined (reading 'map')")
    const { result } = renderHook(() =>
      useConsulta(async () => {
        throw bug
      }, []),
    )

    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.error?.codigo).toBe('SIN_CONEXION')
    expect(reportados).toEqual([bug])
  })

  it('al desmontarse aborta la petición y no pinta lo que llegue tarde', async () => {
    const tarde = diferida<string>()
    let senal: AbortSignal | undefined
    const { result, unmount } = renderHook(() =>
      useConsulta(s => {
        senal = s
        return tarde.promesa
      }, []),
    )

    unmount()
    tarde.resolver('fuera de tiempo')
    await Promise.resolve()

    expect(senal?.aborted).toBe(true)
    expect(result.current.datos).toBeNull()
  })

  it('un aborto no se muestra como error', async () => {
    const { result, unmount } = renderHook(() =>
      useConsulta(s => new Promise((_, rej) => s.addEventListener('abort', () => rej(new DOMException('x', 'AbortError')))), []),
    )
    unmount()
    await Promise.resolve()
    expect(result.current.error).toBeNull()
    expect(reportados).toEqual([])
  })

  it('al cambiar las claves vuelve a «cargando» en el mismo render, sin un paso intermedio mentiroso', async () => {
    const { result, rerender } = renderHook(({ curso }) => useConsulta(async () => `notas de ${curso}`, [curso]), {
      initialProps: { curso: 'mate' },
    })
    await waitFor(() => expect(result.current.datos).toBe('notas de mate'))

    rerender({ curso: 'arte' })

    expect(result.current.cargando).toBe(true)
    await waitFor(() => expect(result.current.datos).toBe('notas de arte'))
  })

  it('una respuesta vieja no pisa a la nueva cuando se cambia rápido de clave', async () => {
    const lenta = diferida<string>()
    const { result, rerender } = renderHook(
      ({ curso }) => useConsulta(() => (curso === 'mate' ? lenta.promesa : Promise.resolve('arte')), [curso]),
      { initialProps: { curso: 'mate' } },
    )

    rerender({ curso: 'arte' })
    await waitFor(() => expect(result.current.datos).toBe('arte'))
    lenta.resolver('mate')
    await Promise.resolve()

    expect(result.current.datos).toBe('arte')
  })

  it('recargar deja los datos a la vista y marca «refrescando»', async () => {
    let n = 0
    const segunda = diferida<number>()
    const { result } = renderHook(() => useConsulta(() => (++n === 1 ? Promise.resolve(1) : segunda.promesa), []))
    await waitFor(() => expect(result.current.datos).toBe(1))

    act(() => result.current.recargar())

    expect(result.current).toMatchObject({ datos: 1, cargando: false, refrescando: true })
    await act(async () => segunda.resolver(2))
    expect(result.current).toMatchObject({ datos: 2, refrescando: false })
  })

  it('solo recarga ante los avisos en vivo de sus temas', async () => {
    const cargar = vi.fn(async () => 'ok')
    renderHook(() => useConsulta(cargar, [], { temas: ['calificacion'] }))
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(1))

    avisar(['tesoreria'])
    expect(cargar).toHaveBeenCalledTimes(1)

    avisar(['tesoreria', 'calificacion'])
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(2))
  })

  it('ante un aviso sin temas (proveedor viejo) recarga por las dudas', async () => {
    const cargar = vi.fn(async () => 'ok')
    renderHook(() => useConsulta(cargar, [], { temas: ['calificacion'] }))
    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(1))

    avisar()

    await waitFor(() => expect(cargar).toHaveBeenCalledTimes(2))
  })
})

describe('useAccion', () => {
  it('devuelve el resultado y marca enCurso mientras dura', async () => {
    const pendiente = diferida<string>()
    const { result } = renderHook(() => useAccion((nota: number) => pendiente.promesa.then(v => `${v} ${nota}`)))

    let devuelto: Promise<string | undefined>
    act(() => {
      devuelto = result.current.ejecutar(18)
    })
    expect(result.current.enCurso).toBe(true)

    await act(async () => pendiente.resolver('guardada'))
    await expect(devuelto!).resolves.toBe('guardada 18')
    expect(result.current.enCurso).toBe(false)
  })

  it('un fallo no lanza: devuelve undefined y deja el error a la vista', async () => {
    const error = new ErrorApi({ codigo: 'CONFLICTO', mensaje: 'Ya entregaste', peticionId: null }, 409)
    const { result } = renderHook(() => useAccion(() => Promise.reject(error)))

    let devuelto: string | undefined = 'sin tocar'
    await act(async () => {
      devuelto = await result.current.ejecutar()
    })

    expect(devuelto).toBeUndefined()
    expect(result.current).toMatchObject({ enCurso: false, error })

    act(() => result.current.limpiarError())
    expect(result.current.error).toBeNull()
  })

  it('si la pantalla ya no está, no toca su estado pero igual reporta el bug', async () => {
    const pendiente = diferida<never>()
    const { result, unmount } = renderHook(() => useAccion(() => pendiente.promesa))

    let devuelto: Promise<unknown>
    act(() => {
      devuelto = result.current.ejecutar()
    })
    unmount()
    const bug = new RangeError('Invalid time value')
    pendiente.rechazar(bug)

    await expect(devuelto!).resolves.toBeUndefined()
    expect(reportados).toEqual([bug])
  })
})
