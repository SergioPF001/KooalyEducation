import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EstadoBienvenidaAlumno } from '@kooaly/api'
import { api, useConsulta } from '@kooaly/api'
import BienvenidaAlumno, { Encuesta } from './BienvenidaAlumno'

vi.mock('@kooaly/api', () => ({
  api: { guardarMiBienvenida: vi.fn(), miBienvenida: vi.fn() },
  useConsulta: vi.fn(), useSesion: () => ({ usuario: { id: 'alumno', nombres: 'Ana' } }),
  mensajeAmable: (e: Error) => e.message,
  OrbeNexa: () => <span aria-label="Nexa" />,
}))

const inicial: EstadoBienvenidaAlumno = {
  completada: false, completadoEn: null, paso: 0, respuestas: {},
  preguntas: [
    { clave: 'nivel', titulo: '¿Cuál es tu nivel?', descripcion: 'Aplicaciones educativas', tipo: 'nivel', opciones: [{ valor: 'basico', etiqueta: 'Básico' }, { valor: 'avanzado', etiqueta: 'Avanzado' }] },
    { clave: 'horasSemanales', titulo: '¿Cuántas horas estudias?', descripcion: 'Fuera de clase', tipo: 'horas', opciones: [] },
    { clave: 'formaAprender', titulo: '¿Cómo aprendes?', descripcion: '', tipo: 'opciones', opciones: [] },
    { clave: 'rama', titulo: 'Tu rama', descripcion: '', tipo: 'opciones', opciones: [] },
    { clave: 'cursoFavoritoId', titulo: 'Tu curso favorito', descripcion: '', tipo: 'cursos', opciones: [{ valor: 'matematica', etiqueta: 'Matemática' }] },
    { clave: 'perfilEstudio', titulo: '¿Cómo te defines?', descripcion: '', tipo: 'opciones', opciones: [{ valor: 'curioso', etiqueta: 'Curioso' }] },
  ],
}
// jsdom no expone AnimationEvent; React usa el nombre WebKit en este entorno.
const animar = () => fireEvent(document.querySelector('section')!, new Event('webkitAnimationEnd', { bubbles: true }))

beforeEach(() => vi.mocked(api.guardarMiBienvenida).mockReset())
afterEach(() => vi.useRealTimers())

describe('bienvenida web', () => {
  it('deja pasar al portal si la cuenta ya completó la encuesta en cualquier dispositivo', () => {
    vi.mocked(useConsulta).mockReturnValue({ datos: { ...inicial, completada: true }, cargando: false, refrescando: false, error: null, recargar: vi.fn() })
    render(<BienvenidaAlumno><p>Mi portal</p></BienvenidaAlumno>)
    expect(screen.getByText('Mi portal')).toBeTruthy()
    expect(screen.queryByText('Empecemos')).toBeNull()
  })
  it('retoma el avance guardado por la app y conserva la selección', () => {
    render(<Encuesta inicial={{ ...inicial, paso: 1, respuestas: { nivel: 'basico' } }} nombre="Ana" alTerminar={vi.fn()} />)
    animar()
    expect(screen.getByRole('button', { name: 'Básico' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Empecemos' })).toBeNull()
  })
  it('exige elegir nivel, guarda el avance y muestra la siguiente pregunta tras la transición', async () => {
    vi.mocked(api.guardarMiBienvenida).mockResolvedValue({ ...inicial, paso: 2, respuestas: { nivel: 'avanzado' } })
    render(<Encuesta inicial={{ ...inicial, paso: 1 }} nombre="Ana" alTerminar={vi.fn()} />)
    animar()
    expect((screen.getByRole('button', { name: 'Continuar' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Avanzado' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(api.guardarMiBienvenida).toHaveBeenCalledWith({ respuestas: { nivel: 'avanzado' }, paso: 2 }))
    await waitFor(() => expect(document.querySelector('.bienvenida-salida')).toBeTruthy())
    animar(); animar()
    expect(screen.getByRole('heading', { name: '¿Cuántas horas estudias?' })).toBeTruthy()
    expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('8')
  })
  it('muestra solo los cursos recibidos del servidor', () => {
    render(<Encuesta inicial={{ ...inicial, paso: 5 }} nombre="Ana" alTerminar={vi.fn()} />)
    animar()
    expect(screen.getByRole('button', { name: 'Matemática' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Otro colegio' })).toBeNull()
  })
  it('no entra al portal si falla el guardado final y permite reintentar sin perder respuestas', async () => {
    vi.useFakeTimers()
    const terminar = vi.fn()
    vi.mocked(api.guardarMiBienvenida).mockRejectedValueOnce(new Error('No hay conexión')).mockResolvedValue({ ...inicial, completada: true })
    render(<Encuesta inicial={{ ...inicial, paso: 6, respuestas: { perfilEstudio: 'curioso', nivel: 'basico', horasSemanales: 8, formaAprender: 'practica', rama: 'artes', cursoFavoritoId: 'matematica' } }} nombre="Ana" alTerminar={terminar} />)
    animar()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    animar(); animar()
    await act(async () => { await Promise.resolve() })
    expect(screen.getByText('No hay conexión')).toBeTruthy()
    expect(terminar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(2700) })
    expect(terminar).toHaveBeenCalledTimes(1)
    expect(api.guardarMiBienvenida).toHaveBeenLastCalledWith(expect.objectContaining({ finalizar: true, respuestas: expect.objectContaining({ perfilEstudio: 'curioso', cursoFavoritoId: 'matematica' }) }))
  })
})
