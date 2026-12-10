/**
 * Formas y estilos de la sección de tesorería.
 *
 * Todo lo que se ve en el panel lo sirve el backend —`usePanelTesoreria`—; acá
 * quedan los colores de cada serie del gráfico, el formato de los importes y
 * la forma de las tablas: qué columnas tiene cada lista y cómo se lee cada
 * celda.
 *
 * Antes este archivo traía también las filas: nueve pagos, ocho pensiones
 * pendientes, siete becas y sus importes, todos inventados y a nombre de
 * «Alumno 1», «Alumno 2»… Se veían igual que los de verdad.
 */

/* ────────────────────────────────────────────────────────────
   Series del gráfico principal
   ──────────────────────────────────────────────────────────── */

/* Las tres que el servidor sabe agregar por mes. Había una cuarta,
   «descuentos», que no tenía nada detrás. */
export type SerieId = 'recaudado' | 'pendiente' | 'vencido'

/** Las series del gráfico, con su color de la paleta categórica. */
export const SERIES: {
  id: SerieId
  label: string
  trazo: string
  relleno: string
  punto: string
  /** Borde del punto del gráfico; va literal para que Tailwind lo genere. */
  borde: string
}[] = [
  {
    id: 'recaudado',
    label: 'Recaudado',
    trazo: 'stroke-chart-1',
    relleno: 'fill-chart-1/10',
    punto: 'bg-chart-1',
    borde: 'border-chart-1',
  },
  {
    id: 'pendiente',
    label: 'Por cobrar',
    trazo: 'stroke-chart-4',
    relleno: 'fill-chart-4/10',
    punto: 'bg-chart-4',
    borde: 'border-chart-4',
  },
  {
    id: 'vencido',
    label: 'Vencido',
    trazo: 'stroke-chart-2',
    relleno: 'fill-chart-2/10',
    punto: 'bg-chart-2',
    borde: 'border-chart-2',
  },
]

/* ────────────────────────────────────────────────────────────
   Totales — las tarjetas bajo el gráfico
   ──────────────────────────────────────────────────────────── */

/**
 * Una tarjeta de total.
 *
 * `chispa` es la serie del mini gráfico: los mismos meses que el grande, así
 * que la tarjeta y la curva cuentan lo mismo. Antes se generaba con un hash y
 * no tenía relación con nada.
 */
export type Total = {
  id: string
  etiqueta: string
  valor: string
  nota: string
  delta: string
  tendencia: 'sube' | 'baja' | 'igual'
  trazo: string
  relleno: string
  chispa: number[]
}

/**
 * Variación de lo último respecto de lo anterior, ya redondeada.
 *
 * Sin base con la que comparar no hay variación que enseñar: se devuelve
 * «igual» en vez de un porcentaje infinito o un 100 % que no significa nada.
 */
export function variacion(serie: number[]): { delta: string; tendencia: Total['tendencia'] } {
  const actual = serie.at(-1) ?? 0
  const previo = serie.at(-2) ?? 0

  if (previo === 0) return { delta: '—', tendencia: 'igual' }

  const cambio = Math.round(((actual - previo) / previo) * 1000) / 10
  if (cambio === 0) return { delta: '0 %', tendencia: 'igual' }

  return {
    delta: `${cambio > 0 ? '+' : ''}${cambio} %`,
    tendencia: cambio > 0 ? 'sube' : 'baja',
  }
}

/* ────────────────────────────────────────────────────────────
   Secciones del panel inferior
   ──────────────────────────────────────────────────────────── */

export type TipoCelda =
  | 'indice'
  | 'principal'
  | 'enlace'
  | 'texto'
  | 'numero'
  | 'monto'
  | 'estado'
  | 'barra'
  /** Botón para retirar la fila; no se exporta. */
  | 'quitar'
  /** Menú de la fila —editar, quitar—; tampoco se exporta. */
  | 'acciones'

export type Columna = {
  key: string
  label: string
  tipo: TipoCelda
  /** Ancho de la columna dentro de la tabla. */
  ancho: string
}

/** Fila de una tabla del panel: una celda por columna. */
export type FilaDatos = Record<string, string | number> & {
  /** Cuando la fila es de un alumno, su id abre el reporte de pagos. */
  alumnoId?: string
}

/**
 * Fila ya colocada en una sección.
 *
 * `filaId` es el identificador de lo que la fila representa —el pago, el
 * cargo, el comprobante—, que es lo que React necesita como `key` y lo que no
 * cambia aunque la lista se reordene al recargarla.
 */
export type Fila = FilaDatos & { filaId: string }

export type SeccionId =
  | 'recientes'
  | 'historial'
  | 'pendientes'
  | 'vencidos'
  | 'comprobantes'
  | 'conceptos'
  | 'becas'
  | 'medios'

/** Formulario que abre la acción de la sección, si tiene una. */
export type Formulario = 'concepto' | 'beca' | 'medio'

export type Seccion = {
  id: SeccionId
  label: string
  titulo: string
  descripcion: string
  columnas: Columna[]
  filas: Fila[]
  /** Botón propio de la sección; va junto al recuento. */
  accion?: { label: string; formulario: Formulario }
}

export type EstadoPago = 'Pagado' | 'Pendiente' | 'Vencido' | 'Parcial' | 'Anulado'

/** Píldora del estado: fondo pastel y texto en color entero. */
export const tonoEstado: Record<EstadoPago, string> = {
  Pagado: 'bg-tertiary-container text-on-tertiary-container',
  Pendiente: 'bg-warning-container text-on-warning-container',
  Vencido: 'bg-error-container text-on-error-container',
  Parcial: 'bg-primary-container text-on-primary-container',
  Anulado: 'bg-surface-container text-on-surface-variant',
}

/** Un dato ausente no es un cero: la pantalla y sus exportaciones muestran «—». */
export function cantidad(valor: number | null | undefined) {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor.toLocaleString('en-US') : '—'
}

/** Importe en soles con separador de miles. */
export function soles(monto: number | null | undefined) {
  const numero = cantidad(monto)
  return numero === '—' ? numero : `S/ ${numero}`
}
