/**
 * Formas y cuentas de la asistencia.
 *
 * Los registros salen del backend (`useAsistenciaDeAula`). Acá quedan la forma
 * con la que trabaja la tabla y las cuentas que no dependen de dónde vengan.
 *
 * La asistencia se toma por clase, no por jornada, así que el estado de un día
 * es el resumen de sus clases y lo calcula el servidor: es una regla del
 * colegio y tiene que dar lo mismo mire quien mire.
 */

/**
 * Cómo le fue a un alumno en un día.
 *
 * `parcial` es el que evita mentir: vino, pero se perdió alguna clase.
 * `sin-registro` es que ese día nadie pasó lista.
 */
export type EstadoAsistencia =
  | 'asistio'
  | 'tardanza'
  | 'parcial'
  | 'falta'
  | 'justificado'
  | 'sin-registro'

/** Un día de clase; es una columna de la tabla. */
export type Sesion = {
  /** Fecha en ISO, p. ej. «2026-06-01». */
  id: string
  /** Mes al que pertenece, ya rotulado: «Junio 2026». */
  mes: string
  /** Día de la semana abreviado: «Lun». */
  dia: string
  /** Día del mes con dos cifras: «01». */
  numero: string
}

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/**
 * Una fecha ISO como columna de la tabla.
 *
 * Se parte la cadena en vez de construir un `Date`: `new Date('2026-06-01')`
 * se interpreta en UTC, y en un huso al oeste el día pintado sería el
 * anterior.
 */
export function sesionDe(iso: string): Sesion {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const fecha = new Date(anio ?? 0, (mes ?? 1) - 1, dia ?? 1)

  return {
    id: iso,
    mes: `${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`,
    dia: DIAS[fecha.getDay()] ?? '',
    numero: String(fecha.getDate()).padStart(2, '0'),
  }
}

/** Agrupa los días por mes, en el orden en que llegan. */
export function sesionesPorMes(sesiones: Sesion[]) {
  return sesiones.reduce<{ mes: string; sesiones: Sesion[] }[]>((meses, sesion) => {
    const ultimo = meses[meses.length - 1]
    if (ultimo?.mes === sesion.mes) ultimo.sesiones.push(sesion)
    else meses.push({ mes: sesion.mes, sesiones: [sesion] })
    return meses
  }, [])
}

/**
 * Porcentaje de asistencia sobre los días que cuentan.
 *
 * Los días sin registro quedan fuera del cálculo —no se puede contar como
 * falta un día en que nadie pasó lista— y las faltas justificadas también: no
 * penalizan, que es para lo que sirve justificarlas. Tardanza y parcial suman
 * como presente: el alumno vino.
 */
export function porcentajeAsistencia(estados: EstadoAsistencia[]): number | null {
  const cuentan = estados.filter(e => e !== 'sin-registro' && e !== 'justificado')
  if (cuentan.length === 0) return null

  const presentes = cuentan.filter(e => e !== 'falta').length
  return Math.round((presentes / cuentan.length) * 100)
}
