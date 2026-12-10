/**
 * Formas y cálculos del tablero de actividades.
 *
 * Las actividades salen del backend (`useTableroDeAsignacion`); acá quedan la
 * forma con la que trabaja el tablero y las cuentas de fechas y plazos, que no
 * dependen de dónde vengan.
 *
 * El estado no se guarda en ninguna parte: se deduce de la ventana de la
 * actividad y de cuánto lleva corregido. Una actividad no está «en curso»
 * porque alguien la marcara, sino porque hoy cae dentro de su plazo.
 */

export type EstadoActividad = 'programada' | 'en-curso' | 'revision' | 'calificada'

export type Actividad = {
  id: string
  titulo: string
  /** Tipo de trabajo: «Tarea», «Evaluación»… */
  tipo: string
  estado: EstadoActividad
  /** Entregas recibidas sobre el total de matriculados. */
  entregas: number
  total: number
  /** Cuántas de esas entregas ya tienen nota. */
  calificadas: number
  docente: string
  /** Si los alumnos ya la ven. En borrador solo existe para su docente. */
  publicada: boolean
  /** Apertura, como la escribe un `datetime-local`: «2026-08-12T08:00». */
  publicado: string
  /** Cierre de entregas, en el mismo formato. Vacío si no vence. */
  entrega: string
  descripcion: string
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']

/**
 * Los cuatro estados con su rótulo en singular y el color del punto. El color
 * va en hexadecimal porque el punto del desplegable se pinta con `style`.
 */
export const estadosActividad: {
  estado: EstadoActividad
  label: string
  color: string
}[] = [
  { estado: 'programada', label: 'Programada', color: '#2D6EF0' },
  { estado: 'en-curso', label: 'En curso', color: '#E39A0B' },
  { estado: 'revision', label: 'Por revisar', color: '#5B4BD1' },
  { estado: 'calificada', label: 'Calificada', color: '#0E9F6E' },
]

/* ── Fechas ──────────────────────────────────────────────────────── */

/** Parte un «2026-08-12T08:00» en sus piezas. */
function partes(fecha: string) {
  const [dia = '', hora = ''] = fecha.split('T')
  const [anio, mes, diaMes] = dia.split('-').map(Number)
  return {
    anio: anio ?? 0,
    mes: mes ?? 1,
    dia: diaMes ?? 1,
    hora: hora.slice(0, 5),
  }
}

/** «12 ago». */
export function etiquetaFecha(fecha: string) {
  if (!fecha) return 'sin fecha'
  const { mes, dia } = partes(fecha)
  return `${dia} ${MESES[mes - 1]}`
}

/** «20:00». */
export function etiquetaHora(fecha: string) {
  return partes(fecha).hora
}

/** «12 ago 2026, 20:00». */
export function etiquetaFechaLarga(fecha: string) {
  if (!fecha) return 'sin fecha'
  const { anio, mes, dia, hora } = partes(fecha)
  return `${dia} ${MESES[mes - 1]} ${anio}, ${hora}`
}

/**
 * Días entre hoy y una fecha; se cuentan por día de calendario.
 *
 * `ahora` entra por parámetro para que el cálculo sea el mismo en toda la
 * pantalla: si cada llamada leyera el reloj por su cuenta, dos tarjetas
 * pintadas en el mismo render podrían caer a un lado y otro de medianoche.
 */
export function diasHasta(fecha: string, ahora: Date = new Date()) {
  if (!fecha) return 0
  const { anio, mes, dia } = partes(fecha)
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  return Math.round((new Date(anio, mes - 1, dia).getTime() - hoy.getTime()) / 86_400_000)
}

/**
 * Rótulo del plazo y si va en rojo. Se calcula sobre las fechas, así que mover
 * la entrega desde la ficha actualiza también la tarjeta.
 */
export function plazoDe(
  actividad: Actividad,
  ahora: Date = new Date()
): { plazo: string; urgente: boolean } {
  if (actividad.estado === 'programada') {
    return {
      plazo: actividad.publicado ? `Inicia ${etiquetaFecha(actividad.publicado)}` : 'Sin publicar',
      urgente: false,
    }
  }

  if (!actividad.entrega) return { plazo: 'Sin fecha de cierre', urgente: false }

  const dias = diasHasta(actividad.entrega, ahora)
  if (dias < 0) {
    return { plazo: `Cerró ${etiquetaFecha(actividad.entrega)}`, urgente: false }
  }
  /* El día que vence, la hora es el dato que importa. */
  if (dias === 0) {
    return { plazo: `Cierra hoy ${etiquetaHora(actividad.entrega)}`, urgente: true }
  }
  if (dias === 1) return { plazo: 'Cierra mañana', urgente: true }

  return { plazo: `Cierra en ${dias} días`, urgente: dias <= 3 }
}
