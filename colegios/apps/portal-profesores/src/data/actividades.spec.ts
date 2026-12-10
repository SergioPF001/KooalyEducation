import { describe, expect, it } from 'vitest'
import {
  horasPara,
  partirVencimiento,
  porPrioridad,
  textoCierre,
  type Actividad,
  type ActividadEstado,
} from './actividades'

/* Fechas armadas en hora local: así las pruebas dan lo mismo en Lima que en
   el servidor de CI, que corre en UTC. */
const local = (anio: number, mes: number, dia: number, hora = 0, minuto = 0) =>
  new Date(anio, mes - 1, dia, hora, minuto)

const AHORA = local(2026, 10, 20, 12)
const enHoras = (h: number) => new Date(AHORA.getTime() + h * 3_600_000).toISOString()

const actividad = (id: string, estado: ActividadEstado, vence: string): Actividad => ({
  id,
  tipo: 'Tarea calificada',
  titulo: id,
  curso: 'Matemática',
  cursoId: 'c-1',
  asignacionId: 'a-1',
  vence,
  estado,
  entregados: 0,
  total: 30,
  calificados: 0,
})

describe('horasPara', () => {
  it('es negativo si el cierre ya pasó', () => {
    expect(horasPara(enHoras(-3), AHORA)).toBeCloseTo(-3)
    expect(horasPara(enHoras(5), AHORA)).toBeCloseTo(5)
  })
})

describe('porPrioridad', () => {
  it('primero lo que apremia y, dentro de cada grupo, lo que cierra antes', () => {
    const lista = [
      actividad('borrador', 'Borrador', enHoras(1)),
      actividad('pendiente-tarde', 'Pendiente', enHoras(200)),
      actividad('por-calificar', 'Por calificar', enHoras(-5)),
      actividad('pendiente-pronto', 'Pendiente', enHoras(100)),
      actividad('urgente', 'Por vencer', enHoras(10)),
    ]

    expect(porPrioridad(lista).map(a => a.id)).toEqual([
      'urgente',
      'pendiente-pronto',
      'pendiente-tarde',
      'por-calificar',
      'borrador',
    ])
  })

  it('lo que no tiene fecha de cierre va al final de su grupo (antes quedaba primero)', () => {
    const lista = [
      actividad('sin-fecha', 'Pendiente', ''),
      actividad('con-fecha', 'Pendiente', enHoras(300)),
    ]
    expect(porPrioridad(lista).map(a => a.id)).toEqual(['con-fecha', 'sin-fecha'])
  })

  it('una fecha ilegible no rompe el orden: se trata como sin fecha', () => {
    const lista = [
      actividad('rota', 'Pendiente', 'no-es-fecha'),
      actividad('vacia', 'Pendiente', ''),
      actividad('buena', 'Pendiente', enHoras(1)),
    ]
    const orden = porPrioridad(lista).map(a => a.id)
    expect(orden[0]).toBe('buena')
    expect(orden).toHaveLength(3)
  })

  it('ordena por instante y no por texto: dos husos distintos se comparan bien', () => {
    const lista = [
      /* Como texto «…T10…» va antes que «…T14…», pero 10:00 en Lima son las
         15:00 en UTC: cierra después. */
      actividad('lima-10h', 'Pendiente', '2026-10-21T10:00:00-05:00'),
      actividad('utc-14h', 'Pendiente', '2026-10-21T14:00:00Z'),
    ]
    expect(porPrioridad(lista).map(a => a.id)).toEqual(['utc-14h', 'lima-10h'])
  })

  it('devuelve una copia y no toca el array de la consulta', () => {
    const lista = [actividad('b', 'Borrador', ''), actividad('a', 'Por vencer', enHoras(1))]
    const original = [...lista]

    const ordenada = porPrioridad(lista)

    expect(ordenada).not.toBe(lista)
    expect(lista).toEqual(original)
  })

  it('una lista vacía no es un problema', () => {
    expect(porPrioridad([])).toEqual([])
  })
})

describe('partirVencimiento', () => {
  it('reparte día, mes y hora en hora local', () => {
    expect(partirVencimiento(local(2026, 3, 5, 9, 7).toISOString())).toEqual({
      dia: '5',
      mes: 'MAR',
      hora: '09:07 hs',
    })
  })

  it.each(['', 'mañana', 'NaN'])('sin fecha legible («%s») pinta el hueco y no «NaN»', iso => {
    expect(partirVencimiento(iso)).toEqual({ dia: '—', mes: '', hora: 'Sin fecha de cierre' })
  })
})

describe('textoCierre', () => {
  it.each([
    [0.5, 'Cierra en menos de 1 h'],
    [5, 'Cierra en 5 h'],
    [23.4, 'Cierra en 23 h'],
    [30, 'Cierra en 1 día'],
    [72, 'Cierra en 3 días'],
    [-0.2, 'Cerró hace 1 h'],
    [-5, 'Cerró hace 5 h'],
    [-30, 'Cerró hace 1 día'],
    [-72, 'Cerró hace 3 días'],
  ])('a %s h del cierre dice «%s»', (horas, esperado) => {
    expect(textoCierre(enHoras(horas), AHORA)).toBe(esperado)
  })

  it.each(['', 'fecha-rota'])('sin fecha legible («%s») no escribe «NaN»', iso => {
    expect(textoCierre(iso, AHORA)).toBe('Sin fecha de cierre')
  })
})
