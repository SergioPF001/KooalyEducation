import { describe, expect, it } from 'vitest'
import {
  diasConClase,
  etiquetaHora,
  etiquetaSemana,
  FIN_JORNADA,
  franjaDe,
  INICIO_JORNADA,
  posicionEn,
  ventanaDe,
} from './horario'

const hm = (h: number, m = 0) => h * 60 + m

describe('ventanaDe', () => {
  it('cubre todos los bloques redondeando a la hora en punto hacia afuera', () => {
    const ventana = ventanaDe([
      { inicio: hm(7, 45), fin: hm(9, 15) },
      { inicio: hm(11), fin: hm(13, 30) },
    ])
    expect(ventana).toEqual({ inicio: hm(7), fin: hm(14), horas: [hm(7), hm(8), hm(9), hm(10), hm(11), hm(12), hm(13)] })
  })

  it('sin bloques usa la jornada por defecto (esqueleto, horario sin asignar)', () => {
    expect(ventanaDe([])).toMatchObject({ inicio: INICIO_JORNADA, fin: FIN_JORNADA })
  })

  it('nunca da una ventana de alto cero: dividir por ella borraría todos los bloques', () => {
    const ventana = ventanaDe([{ inicio: hm(10), fin: hm(10) }])
    expect(ventana.fin - ventana.inicio).toBeGreaterThan(0)
    expect(Number.isFinite(posicionEn(hm(10), ventana))).toBe(true)
  })
})

describe('posicionEn', () => {
  it('ubica un instante en porcentaje de la ventana', () => {
    const ventana = { inicio: hm(8), fin: hm(12), horas: [] }
    expect(posicionEn(hm(8), ventana)).toBe(0)
    expect(posicionEn(hm(10), ventana)).toBe(50)
    expect(posicionEn(hm(12), ventana)).toBe(100)
  })
})

describe('franjaDe', () => {
  it('mide la franja real de los bloques', () => {
    expect(
      franjaDe([
        { inicio: hm(7, 45), fin: hm(9) },
        { inicio: hm(12), fin: hm(13, 30) },
      ]),
    ).toBe('07:45–13:30')
  })

  it('sin bloques no inventa una jornada', () => {
    expect(franjaDe([])).toBe('sin clases')
  })
})

describe('diasConClase', () => {
  it('nombra el rango de días con clase', () => {
    expect(diasConClase([{ dia: 0 }, { dia: 4 }, { dia: 2 }])).toBe('Lunes a Viernes')
  })

  it('un solo día va suelto', () => {
    expect(diasConClase([{ dia: 3 }, { dia: 3 }])).toBe('Jueves')
  })

  it('ignora los bloques sin día', () => {
    expect(diasConClase([{ dia: null }])).toBe('sin días asignados')
    expect(diasConClase([])).toBe('sin días asignados')
  })

  /* El backend guarda `dia_semana BETWEEN 1 AND 5` (CHECK en la tabla), y el
     mapeo resta uno: 0..4 es todo lo que puede llegar. Si algún día se abren
     los sábados, esta prueba avisa que hay que ampliar `diasHorario`. */
  it('cubre los cinco días que permite la base de datos', () => {
    for (let dia = 0; dia < 5; dia++) {
      expect(diasConClase([{ dia }])).not.toMatch(/undefined/)
    }
  })
})

describe('etiquetaHora', () => {
  it.each([
    [0, '00:00'],
    [hm(9, 5), '09:05'],
    [hm(23, 59), '23:59'],
  ])('%s minutos se leen «%s»', (minutos, esperado) => {
    expect(etiquetaHora(minutos)).toBe(esperado)
  })
})

describe('etiquetaSemana', () => {
  const semana = (desde: Date) =>
    Array.from({ length: 5 }, (_, i) => new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + i))

  it('con un solo mes lo nombra una vez', () => {
    expect(etiquetaSemana(semana(new Date(2026, 7, 17)))).toBe('17 – 21 de agosto de 2026')
  })

  it('cuando la semana cruza de mes nombra los dos', () => {
    expect(etiquetaSemana(semana(new Date(2026, 7, 31)))).toBe('31 de agosto – 4 de septiembre de 2026')
  })

  it('cuando cruza de año también', () => {
    expect(etiquetaSemana(semana(new Date(2026, 11, 30)))).toBe('30 de diciembre – 3 de enero de 2027')
  })
})
