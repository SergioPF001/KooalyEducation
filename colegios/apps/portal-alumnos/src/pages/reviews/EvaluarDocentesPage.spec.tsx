import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api, CRITERIOS_RESENA, type DocenteParaResenar } from '@kooaly/api'
import EvaluarDocentesPage from './EvaluarDocentesPage'

vi.mock('@kooaly/api', async () => ({
  api: { estadoEncuesta: vi.fn(), docentesParaResenar: vi.fn(), guardarResena: vi.fn() },
  ...await import('../../../../../packages/api/src/consulta'),
  ...await import('../../../../../packages/api/src/resenas'),
  ...await import('../../../../../packages/api/src/EstadoCarga'),
  ...await import('../../../../../packages/api/src/EstadoVacio'),
  ...await import('../../../../../packages/api/src/Esqueleto'),
  ...await import('../../../../../packages/api/src/tituloPagina'),
  mensajeAmable: (error: Error) => error.message,
}))
vi.mock('../../datos', () => ({ useHorario: () => ({ cursos: [] }) }))
vi.mock('../../components/layout/AccountMenu', () => ({ default: () => null }))

const docente: DocenteParaResenar = {
  asignacionId: 'algebra', curso: 'Álgebra y Funciones', area: 'Matemática',
  docenteId: 'lucia', docente: 'Lucía Ramírez Vega', avatarUrl: null,
  enviada: false, resena: null,
}
const puntajes = { dominio: 8, claridad: 8, metodologia: 8, trato: 8, organizacion: 8, evaluacion: 8, general: 8 }

beforeEach(() => {
  vi.mocked(api.estadoEncuesta).mockResolvedValue({ modo: 'abierta', abierta: true, abreEn: null, cierraEn: null, periodo: null, pendientes: 1 })
  vi.mocked(api.docentesParaResenar).mockResolvedValue([docente])
  vi.mocked(api.guardarResena).mockReset()
  vi.mocked(api.guardarResena).mockResolvedValue(undefined)
})

function abrir() {
  return render(<MemoryRouter initialEntries={['/evaluar-docentes']}><EvaluarDocentesPage /></MemoryRouter>)
}

it('muestra Encuestas en la cabecera y guarda los siete puntajes antes de actualizar el avance', async () => {
  abrir()
  expect(within(screen.getByRole('navigation', { name: 'Ubicación' })).getByText('Encuestas')).toBeTruthy()
  expect(within(screen.getByRole('navigation', { name: 'Ubicación' })).queryByText('Académico')).toBeNull()
  expect(screen.getByRole('heading', { level: 1, name: 'Encuestas' })).toBeTruthy()
  const grupos = await screen.findAllByRole('radiogroup')
  const enviar = screen.getByRole('button', { name: 'Enviar reseña' }) as HTMLButtonElement
  expect(enviar.disabled).toBe(true)
  expect(grupos).toHaveLength(CRITERIOS_RESENA.length)
  for (const grupo of grupos) fireEvent.click(within(grupo).getByRole('radio', { name: '8' }))
  fireEvent.change(screen.getByLabelText('¿Qué es lo que más valoras de su enseñanza?'), { target: { value: '  Explica con ejemplos  ' } })
  vi.mocked(api.docentesParaResenar).mockResolvedValue([{ ...docente, enviada: true, resena: { ...puntajes, fortalezas: 'Explica con ejemplos', mejoras: null, comentario: null, actualizadaEn: '2026-12-07T12:00:00Z' } }])
  fireEvent.click(enviar)
  await waitFor(() => expect(api.guardarResena).toHaveBeenCalledWith({ asignacionId: 'algebra', ...puntajes, fortalezas: 'Explica con ejemplos', mejoras: undefined, comentario: undefined }))
  await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Encuestas completadas' }).getAttribute('aria-valuenow')).toBe('1'))
})

it('recupera una reseña enviada y conserva los demás puntajes al editar un aspecto', async () => {
  vi.mocked(api.docentesParaResenar).mockResolvedValue([{ ...docente, enviada: true, resena: { ...puntajes, fortalezas: null, mejoras: null, comentario: 'Seguir practicando', actualizadaEn: '2026-12-07T12:00:00Z' } }])
  abrir()
  fireEvent.click(await screen.findByRole('button', { name: /Lucía Ramírez Vega/ }))
  const grupo = screen.getByRole('radiogroup', { name: CRITERIOS_RESENA[0].pregunta })
  expect((within(grupo).getByRole('radio', { name: '8' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(within(grupo).getByRole('radio', { name: '6' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(api.guardarResena).toHaveBeenCalledWith({ asignacionId: 'algebra', ...puntajes, [CRITERIOS_RESENA[0].clave]: 6, fortalezas: undefined, mejoras: undefined, comentario: 'Seguir practicando' }))
})

it('muestra el estado cerrado sin permitir responder la encuesta', async () => {
  vi.mocked(api.estadoEncuesta).mockResolvedValue({ modo: 'cerrada', abierta: false, abreEn: null, cierraEn: null, periodo: null, pendientes: null })
  abrir()
  expect(await screen.findByText('La encuesta no está abierta')).toBeTruthy()
  expect(screen.queryByRole('radiogroup')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Enviar reseña' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Volver a mis cursos' }).getAttribute('href')).toBe('/home')
})
