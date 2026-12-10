/**
 * Formas y rótulos del reporte de pagos.
 *
 * Los datos los sirve el backend —`useReportePagos`, `usePagosDeAlumno` y
 * `useCatalogoTesoreria`—; acá quedan los tipos que comparten las pantallas,
 * los filtros de las píldoras y el formato de los importes.
 *
 * Lo que había y ya no: una fecha de «hoy» fija en agosto de 2026, una tabla
 * de pensiones por nivel, una lista de medios de pago escrita a mano y una
 * mora de quince soles por cuota vencida que se sumaba en pantalla y no
 * viajaba con el cobro.
 */

export const MES3 = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'set',
  'oct',
  'nov',
  'dic',
]

export const MES_LARGO = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** Un mes del año con sus cuotas; lo pinta el desglose del reporte. */
export type MesDelAnio = {
  mes: number
  etiqueta: string
  cuotas: Pago[]
  monto: number
  estado: EstadoCuota
}

export type EstadoReporte = 'Al día' | 'Con deuda'

/**
 * Un alumno con su estado de cobranza.
 *
 * La forma la construye `useReportePagos` desde la cobranza del servidor;
 * aquí vive el tipo, que es lo que comparten las pantallas.
 */
export type AlumnoReporte = import('../datos').AlumnoReportePanel

/** Filtros de la píldora: recortan la lista sin tocar el orden. */
export type FiltroReporte = 'todos' | 'al-dia' | 'deuda' | 'becados'

export const FILTROS: { id: FiltroReporte; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'al-dia', label: 'Al día' },
  { id: 'deuda', label: 'Con deuda' },
  { id: 'becados', label: 'Becados' },
]

/**
 * El reporte de pagos lo sirve el backend.
 *
 * Antes se generaba aquí con un hash del id del alumno: deuda, becas y fechas
 * de pago inventadas de forma determinista. Ahora sale de `useReportePagos`,
 * que lo arma con la cobranza real —la misma vista materializada que alimenta
 * el tablero—, así que las cifras de esta pantalla y las del inicio coinciden.
 */

export function porFiltro(lista: AlumnoReporte[], filtro: FiltroReporte) {
  switch (filtro) {
    case 'al-dia':
      return lista.filter(a => a.estado === 'Al día')
    case 'deuda':
      return lista.filter(a => a.estado === 'Con deuda')
    case 'becados':
      return lista.filter(a => a.beca)
    default:
      return lista
  }
}

/** Importe en soles con separador de miles. */
export function soles(monto: number) {
  return `S/ ${monto.toLocaleString('en-US')}`
}

/* ────────────────────────────────────────────────────────────
   Ficha del alumno
   ──────────────────────────────────────────────────────────── */

export type Ficha = {
  codigo: string
  dni: string
  tipoDocumento: string | null
  correo: string
  telefonoAlumno: string
  nacimiento: string
  direccion: string
  apoderado: string | null
  parentesco: string | null
  telefonoApoderado: string
  correoApoderado: string
  matricula: string
}

/**
 * La ficha personal la sirve el backend.
 *
 * Se generaba aquí con un hash del id: DNI, dirección y teléfono inventados.
 * Ahora viene de `/personas/alumnos/:id/ficha`, que devuelve lo que el colegio
 * tiene registrado de verdad —incluidos los huecos, que también son un dato—.
 */

/* ────────────────────────────────────────────────────────────
   Historial de pagos del alumno
   ──────────────────────────────────────────────────────────── */

export type EstadoCuota = 'Pagado' | 'Pendiente' | 'Próximo'

export type Pago = {
  id: string
  concepto: string
  /** Periodo al que corresponde la cuota, p. ej. «Ago 2026». */
  periodo: string
  vence: string
  pagadoEl: string | null
  medio: string | null
  comprobante: string | null
  /** Id opaco del comprobante: necesario para descargarlo sin exponer rutas de archivos. */
  comprobanteId: string | null
  monto: number
  estado: EstadoCuota
  anio: number
  /** Mes de la cuota, con enero en 0. */
  mes: number
  /** Clave cronológica: año, mes y orden dentro del mes. */
  orden: number
}

/** Píldora del historial; los estados son los mismos de las tarjetas. */
export const FILTROS_PAGO: { id: 'todos' | EstadoCuota; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'Pagado', label: 'Pagado' },
  { id: 'Pendiente', label: 'Pendiente' },
  { id: 'Próximo', label: 'Próximo' },
]

/** Píldora del estado: fondo pastel y texto en color entero. */
export const tonoCuota: Record<EstadoCuota, string> = {
  Pagado: 'bg-tertiary-container text-on-tertiary-container',
  Pendiente: 'bg-error-container text-on-error-container',
  Próximo: 'bg-surface-container text-on-surface-variant',
}

/**
 * El historial de cuotas lo sirve el backend.
 *
 * Se generaba aquí, año por año, a partir del hash del alumno. Ahora sale de
 * `usePagosDeAlumno`, que combina el estado de cuenta —lo que se debe— con el
 * historial de pagos —lo que se recibió—, que son dos endpoints distintos
 * porque son dos preguntas distintas.
 */

export type ResumenPagos = {
  pagado: number
  cuotasPagadas: number
  pendiente: number
  cuotasPendientes: number
  /** La cuota que vence antes de las que aún no vencieron; null si no hay. */
  proximo: Pago | null
}

export function resumenDe(pagos: Pago[]): ResumenPagos {
  const pagados = pagos.filter(p => p.estado === 'Pagado')
  const pendientes = pagos.filter(p => p.estado === 'Pendiente')
  const proximos = pagos.filter(p => p.estado === 'Próximo')

  return {
    pagado: pagados.reduce((suma, p) => suma + p.monto, 0),
    cuotasPagadas: pagados.length,
    pendiente: pendientes.reduce((suma, p) => suma + p.monto, 0),
    cuotasPendientes: pendientes.length,
    // La lista va del más reciente al más antiguo: el próximo a vencer es el
    // último de los que aún no vencieron.
    proximo: proximos.length > 0 ? proximos[proximos.length - 1] : null,
  }
}

/** Recaudado por año del alumno; alimenta el desglose del resumen. */
export function porAnio(pagos: Pago[]) {
  const mapa = new Map<number, { pagado: number; cuotas: number }>()

  pagos.forEach(pago => {
    if (pago.estado !== 'Pagado') return
    const previo = mapa.get(pago.anio) ?? { pagado: 0, cuotas: 0 }
    mapa.set(pago.anio, {
      pagado: previo.pagado + pago.monto,
      cuotas: previo.cuotas + 1,
    })
  })

  return [...mapa.entries()]
    .map(([anio, datos]) => ({ anio, ...datos }))
    .sort((a, b) => b.anio - a.anio)
}

/* ────────────────────────────────────────────────────────────
   Registro de un pago
   ──────────────────────────────────────────────────────────── */

export type TipoCargo = 'Pendiente' | 'Próximo' | 'Opcional'

/** Algo que se le puede cobrar al alumno en este momento. */
export type Cargo = {
  id: string
  concepto: string
  /** Periodo de la cuota, o la periodicidad del concepto suelto. */
  detalle: string
  vence: string
  monto: number
  tipo: TipoCargo
  /** Para editarlo: importe sin beca, descuento, lo ya pagado y el día de vencimiento. */
  montoBruto: number
  descuento: number
  pagado: number
  venceDia: string
}

/**
 * No hay recargo por atraso.
 *
 * Había una mora fija de quince soles por cuota vencida que el formulario
 * sumaba al total: el recibo decía un importe y al servidor viajaba otro. Si el
 * colegio cobra mora, es un concepto cobrable más —con su cargo y su fecha—,
 * no una cuenta hecha en la pantalla.
 */

/**
 * Marca como pagados los cargos elegidos. Las cuotas del calendario cambian
 * de estado; los conceptos sueltos entran como movimientos nuevos. Después se
 * rehacen los totales del alumno, que es lo que mira la lista de Reportes.
 */
/**
 * Registrar un cobro es una escritura del servidor.
 *
 * Antes mutaba la lista en memoria y fabricaba un número de comprobante: el
 * pago se veía en pantalla y desaparecía al recargar. Ahora lo hace
 * `useAccionesPagos().registrar`, que crea el pago, lo aplica a sus cargos en
 * una transacción y deja el comprobante en la base.
 */

export function porMes(pagos: Pago[], anio: number): MesDelAnio[] {
  const meses = new Map<number, Pago[]>()

  pagos
    .filter(p => p.anio === anio)
    .forEach(pago => meses.set(pago.mes, [...(meses.get(pago.mes) ?? []), pago]))

  return [...meses.entries()]
    .sort(([a], [b]) => a - b)
    .map(([mes, cuotas]) => {
      const pagadas = cuotas.filter(c => c.estado === 'Pagado')
      const estado: EstadoCuota = cuotas.some(c => c.estado === 'Pendiente')
        ? 'Pendiente'
        : pagadas.length === cuotas.length
          ? 'Pagado'
          : 'Próximo'

      return {
        mes,
        etiqueta: `${MES_LARGO[mes][0].toUpperCase()}${MES_LARGO[mes].slice(1)}`,
        // Dentro del mes se leen en el orden en que se emitieron.
        cuotas: [...cuotas].sort((a, b) => a.orden - b.orden),
        monto: cuotas.reduce((suma, c) => suma + c.monto, 0),
        pagado: pagadas.reduce((suma, c) => suma + c.monto, 0),
        estado,
      }
    })
}

/** Años con movimiento del alumno, del más reciente al más antiguo. */
export function aniosDe(pagos: Pago[]) {
  return [...new Set(pagos.map(p => p.anio))].sort((a, b) => b - a)
}
