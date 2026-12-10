import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { AgendaHorario, type EntregaAgenda } from './AgendaHorario'
import type { BloqueCalendarioHorario } from './CalendarioHorario'

const hoy = new Date(2026, 11, 8, 12)
const bloques: BloqueCalendarioHorario[] = [
  { id: 'algebra', titulo: 'Álgebra y Funciones', docente: 'Lucía Ramírez', dia: 1, inicio: 465, fin: 510, tipo: 'clase', modalidad: 'presencial' },
  { id: 'ciencia', titulo: 'Ciencia y Tecnología', docente: 'Daniela Rojas', dia: 5, inicio: 900, fin: 960, tipo: 'clase', modalidad: 'virtual' },
  { id: 'receso', titulo: 'Receso', dia: null, inicio: 600, fin: 620, tipo: 'receso' },
]
const tarea: EntregaAgenda = { id: 'tarea', titulo: 'Práctica de funciones', curso: 'Álgebra', vence: new Date(2026, 11, 8, 7).toISOString(), docente: 'Lucía Ramírez', ruta: '/clases/algebra/tarea/tarea' }

function montar(eventos = bloques, fecha = hoy, entregas: EntregaAgenda[] = []) {
  return render(<MemoryRouter><AgendaHorario bloques={eventos} entregas={entregas} hoy={fecha} rutaBloque={b => `/clases/${b.id}`} /></MemoryRouter>)
}

it('conserva los siete días y la información y acceso a cada clase, sin selector de vista mensual', () => {
  montar()
  expect(screen.getByRole('heading', { name: 'Tu Horario' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Mes', exact: true })).toBeNull()
  expect(screen.getByText('Clase', { exact: true })).toBeTruthy()
  expect(screen.getByText('Entrega', { exact: true })).toBeTruthy()
  const martes = screen.getByRole('region', { name: /martes, 8 de diciembre de 2026/ })
  const clase = within(martes).getByRole('link', { name: /Álgebra y Funciones/ })
  expect(clase.getAttribute('href')).toBe('/clases/algebra')
  expect(clase.textContent).toContain('07:45 – 08:30')
  expect(clase.textContent).toContain('Lucía Ramírez')
  expect(clase.textContent).toContain('Presencial')
  expect(within(screen.getByRole('region', { name: /sábado, 12 de diciembre de 2026/ })).getByText('Virtual')).toBeTruthy()
  expect(screen.getByRole('region', { name: /domingo, 13 de diciembre de 2026/ })).toBeTruthy()
})

it('navega las semanas a través del cambio de año y Hoy restaura la semana actual', () => {
  montar([], new Date(2026, 11, 31, 12))
  fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente', exact: true }))
  expect(screen.getByRole('region', { name: /lunes, 4 de enero de 2027/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Hoy', exact: true }))
  expect(screen.getByRole('region', { name: /lunes, 28 de diciembre de 2026/ })).toBeTruthy()
})

it('permite elegir una fecha del selector y volver a la semana actual', () => {
  montar([])
  fireEvent.click(screen.getByRole('button', { name: /7 dic.*13 dic/ }))
  const selector = screen.getByRole('dialog', { name: 'Seleccionar semana' })
  fireEvent.click(within(selector).getByRole('button', { name: 'Mes siguiente' }))
  fireEvent.click(within(selector).getByRole('button', { name: '1 de enero de 2027', exact: true }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('region', { name: /viernes, 1 de enero de 2027/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /28 dic.*3 ene/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Volver a esta semana', exact: true }))
  expect(screen.getByRole('region', { name: /martes, 8 de diciembre de 2026/ })).toBeTruthy()
})

it('ubica las entregas por su fecha real, las ordena con las clases y no las repite cada semana', () => {
  montar(bloques, hoy, [tarea, { ...tarea, id: 'sin-fecha', titulo: 'Sin fecha', vence: '' }, { ...tarea, id: 'invalida', titulo: 'Fecha inválida', vence: 'no-es-una-fecha' }])
  const martes = screen.getByRole('region', { name: /martes, 8 de diciembre de 2026/ })
  const enlaces = within(martes).getAllByRole('link')
  expect(enlaces[0].getAttribute('href')).toBe(tarea.ruta)
  expect(enlaces[0].textContent).toContain('Entrega · 07:00')
  expect(enlaces[0].textContent).toContain('Lucía Ramírez')
  expect(enlaces[1].textContent).toContain('Álgebra y Funciones')
  expect(screen.queryByText('Sin fecha')).toBeNull()
  expect(screen.queryByText('Fecha inválida')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente', exact: true }))
  expect(screen.queryByText(tarea.titulo)).toBeNull()
  expect(screen.getByText('Álgebra y Funciones')).toBeTruthy()
})

it('agrupa el almuerzo arriba del calendario y no crea tarjetas de pausas', () => {
  const almuerzos = [0, 1, 2, 3, 4].map(dia => ({ id: `almuerzo-${dia}`, titulo: 'Almuerzo', dia, inicio: 780, fin: 840, tipo: 'almuerzo' as const }))
  montar([...bloques, ...almuerzos])
  const resumen = screen.getByRole('complementary', { name: 'Pausas del horario' })
  expect(resumen.textContent).toContain('Almuerzo 13:00 – 14:00')
  expect(resumen.textContent?.match(/Almuerzo/g)).toHaveLength(1)
  expect(resumen.textContent).toContain('Receso 10:00 – 10:20')
  expect(within(screen.getByRole('region', { name: /martes, 8 de diciembre de 2026/ })).queryByText('Almuerzo')).toBeNull()
  expect(within(screen.getByRole('region', { name: /martes, 8 de diciembre de 2026/ })).queryByText('Receso')).toBeNull()
})

it('una semana con entregas y sin clases sigue mostrando sus actividades', () => {
  montar([], hoy, [tarea])
  expect(screen.getByRole('link', { name: /Práctica de funciones/ })).toBeTruthy()
  expect(screen.queryByText('No hay actividades esta semana')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente', exact: true }))
  expect(screen.getByText('No hay actividades esta semana')).toBeTruthy()
})

it('distingue la carga de una semana sin actividades', () => {
  const vista = render(<AgendaHorario bloques={[]} hoy={hoy} cargando />)
  expect(screen.queryByText('No hay actividades esta semana')).toBeNull()
  expect(screen.getByText('Cargando tu horario…')).toBeTruthy()
  vista.rerender(<AgendaHorario bloques={[]} hoy={hoy} />)
  expect(screen.getByText('No hay actividades esta semana')).toBeTruthy()
})
