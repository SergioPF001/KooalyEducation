import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { useRecaudacion } from '../../datos'
import { soles, variacion, type Total } from '../../data/pensiones'
import { TotalesPagosEsqueleto } from '../esqueletos/Carga'

/* ────────────────────────────────────────────────────────────
   Los totales que van bajo el gráfico: lo cobrado este mes, lo
   del año, lo que queda por cobrar y lo vencido. Cada tarjeta
   lleva su chispa al pie —los mismos meses que el gráfico
   grande—, con el color de la serie que le corresponde.

   Todo sale de la misma recaudación que dibuja el gráfico, así
   que las tarjetas y la curva no pueden contradecirse.
   ──────────────────────────────────────────────────────────── */

export default function TarjetasTotales() {
  const { puntos, cargando } = useRecaudacion()

  if (cargando && puntos.length === 0) return <TotalesPagosEsqueleto />

  const recaudado = puntos.map(p => p.recaudado)
  const pendiente = puntos.map(p => p.pendiente)
  const vencido = puntos.map(p => p.vencido)

  /* La serie llega hasta el mes en curso, haya movimiento o no: el último
     punto es este mes, no «el último con movimiento». */
  const ultimo = puntos.at(-1)
  const anio = recaudado.reduce((total, v) => total + v, 0)
  const mesesConCobros = recaudado.filter(v => v > 0).length
  /* Lo vencido se arrastra: lo que venció en agosto y nadie pagó sigue
     vencido en diciembre. Mirar solo el último mes decía «ningún cargo
     vencido» con meses enteros sin cobrar. */
  const vencidoTotal = vencido.reduce((total, v) => total + v, 0)

  const totales: Total[] = [
    {
      id: 'mes',
      etiqueta: 'Recaudado este mes',
      valor: soles(ultimo?.recaudado ?? 0),
      nota: ultimo?.recaudado ? `${ultimo.etiqueta} · mes en curso` : 'Sin cobros este mes',
      ...variacion(recaudado),
      trazo: 'stroke-chart-1',
      relleno: 'fill-chart-1/10',
      chispa: recaudado,
    },
    {
      id: 'anio',
      etiqueta: 'Recaudado en el año',
      valor: soles(anio),
      nota:
        mesesConCobros > 0
          ? `${mesesConCobros} ${mesesConCobros === 1 ? 'mes' : 'meses'} con cobros`
          : 'Sin cobros en el año',
      /* El acumulado del año solo crece, así que una variación mes contra mes
         no diría nada: se deja el total y punto. */
      delta: '—',
      tendencia: 'igual',
      trazo: 'stroke-chart-1',
      relleno: 'fill-chart-1/10',
      chispa: recaudado.map((_, i) => recaudado.slice(0, i + 1).reduce((s, v) => s + v, 0)),
    },
    {
      id: 'pendiente',
      etiqueta: 'Por cobrar',
      valor: soles(ultimo?.pendiente ?? 0),
      nota: ultimo?.pendiente ? 'Cargos del mes sin pagar' : 'Nada pendiente este mes',
      ...variacion(pendiente),
      trazo: 'stroke-chart-4',
      relleno: 'fill-chart-4/10',
      chispa: pendiente,
    },
    {
      id: 'vencido',
      etiqueta: 'Vencido',
      valor: soles(vencidoTotal),
      nota: vencidoTotal > 0 ? 'Pasada la fecha de pago' : 'Ningún cargo vencido',
      /* Es un acumulado, no el dato de un mes: sin variación. */
      delta: '—',
      tendencia: 'igual',
      trazo: 'stroke-chart-2',
      relleno: 'fill-chart-2/10',
      chispa: vencido,
    },
  ]

  return (
    <section
      aria-label="Totales recaudados"
      className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4"
    >
      {totales.map(total => (
        <TarjetaTotal key={total.id} {...total} />
      ))}
    </section>
  )
}

function TarjetaTotal({ etiqueta, valor, nota, delta, tendencia, trazo, relleno, chispa }: Total) {
  const Tendencia = tendencia === 'sube' ? TrendingUp : tendencia === 'baja' ? TrendingDown : Minus
  const tono = tendencia === 'igual' ? 'text-on-surface-variant' : 'text-tertiary'

  return (
    <article className="relative flex h-[136px] flex-col overflow-hidden rounded-[14px] bg-surface p-[18px] transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold leading-4 text-on-surface-variant">{etiqueta}</p>
        <p className="shrink-0 text-[17px] font-bold leading-5 tabular-nums text-on-surface">
          {valor}
        </p>
      </div>

      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-on-surface-variant">
        <Tendencia size={13} strokeWidth={2} className={`shrink-0 ${tono}`} />
        <span className={tono}>{delta}</span>
        <span className="truncate">· {nota}</span>
      </p>

      {/* Chispa a sangre: el trazo no escala, así que el grosor no se deforma */}
      <Chispa datos={chispa} trazo={trazo} relleno={relleno} />
    </article>
  )
}

/** Mini gráfico de línea sin ejes; se normaliza contra su propio rango. */
function Chispa({ datos, trazo, relleno }: { datos: number[]; trazo: string; relleno: string }) {
  /* Con un solo punto no hay línea que trazar, y con ninguno tampoco: la
     tarjeta se queda con su cifra, que es lo que importa. */
  if (datos.length < 2) return null

  const min = Math.min(...datos)
  const max = Math.max(...datos)
  // Un rango plano dejaría la curva pegada a un borde; se centra en su lugar.
  const rango = max - min || 1

  const linea = datos
    .map((v, i) => `${(i / (datos.length - 1)) * 100} ${100 - ((v - min) / rango) * 88 - 6}`)
    .join(' L ')

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[52px] w-full"
    >
      <path d={`M ${linea} L 100 100 L 0 100 Z`} stroke="none" className={relleno} />
      <path
        d={`M ${linea}`}
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className={trazo}
      />
    </svg>
  )
}
