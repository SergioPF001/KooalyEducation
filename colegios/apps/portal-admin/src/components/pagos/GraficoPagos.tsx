import { useState } from 'react'
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { MenuOpciones } from '../ui/explorador'
import { EstadoCarga } from '@kooaly/api'
import { descargarBlob, useExportar } from '../exportar/useExportar'
import { informeRecaudacion, mesLargo } from '../exportar/informes'
import { graficoRecaudacion } from '../exportar/recaudacion'
import { nombreArchivo } from '../exportar/modelo'
import { useRecaudacion } from '../../datos'
import { SERIES, soles, type SerieId } from '../../data/pensiones'
import { GraficoPagosEsqueleto } from '../esqueletos/Carga'

/* ────────────────────────────────────────────────────────────
   Gráfico principal de la sección: la recaudación del año mes
   a mes, con las series de la leyenda como interruptores.

   Va mes a mes porque es la granularidad con la que el servidor
   agrega los cargos y los pagos; ofrecer «por día» obligaría a
   inventar el reparto dentro del mes.

   Las curvas van en un SVG estirado —el trazo no se deforma
   porque no escala con la caja— y los puntos, el cursor y el
   globo son capas HTML por encima, así los círculos quedan
   redondos a cualquier ancho sin medir el contenedor.
   ──────────────────────────────────────────────────────────── */

/** Alto del área de trazado; los rótulos de los ejes viven fuera. */
const ALTO = 244
/** Hueco de los rótulos del eje Y, a cada lado del trazado. */
const EJE = 52

/** Rótulo del eje Y: los miles se abrevian para no cargar la columna. */
function eje(valor: number) {
  if (valor === 0) return '0'
  if (valor >= 1000) return `${Math.round(valor / 100) / 10}k`.replace('.0k', 'k')
  return String(valor)
}

/** Techo y líneas de la rejilla: paso redondo y unas seis divisiones. */
function rejilla(maximo: number) {
  const bruto = maximo / 6
  const magnitud = Math.pow(10, Math.floor(Math.log10(bruto || 1)))
  const paso = [1, 2, 2.5, 5, 10].map(m => m * magnitud).find(p => p >= bruto) ?? magnitud * 10
  const techo = Math.max(Math.ceil(maximo / paso) * paso, paso)
  return { techo, lineas: Array.from({ length: Math.round(techo / paso) + 1 }, (_, i) => i * paso) }
}

export default function GraficoPagos() {
  /* Arranca con la recaudación sola, que es la lectura principal de la
     página; el resto de las series se suman desde la leyenda. */
  const [activas, setActivas] = useState<SerieId[]>(['recaudado'])
  const [indice, setIndice] = useState<number | null>(null)

  const { puntos, cargando, error, recargar } = useRecaudacion()
  const { exportar, error: falloExportar, institucion } = useExportar()
  const [dibujando, setDibujando] = useState(false)

  /** El gráfico con las series encendidas, como imagen: lo que se ve, en PNG. */
  async function descargarPng() {
    if (dibujando) return
    setDibujando(true)
    try {
      const { blob } = await graficoRecaudacion(puntos, institucion, activas)
      const desde = puntos[0] ? mesLargo(puntos[0].mes) : ''
      descargarBlob(blob, `${nombreArchivo(`Recaudacion ${desde}`)}.png`)
    } finally {
      setDibujando(false)
    }
  }

  if (cargando && puntos.length === 0) return <GraficoPagosEsqueleto />

  const etiquetas = puntos.map(p => p.etiqueta)
  const valores: Record<SerieId, number[]> = {
    recaudado: puntos.map(p => p.recaudado),
    pendiente: puntos.map(p => p.pendiente),
    vencido: puntos.map(p => p.vencido),
  }
  const n = etiquetas.length

  // La escala se recalcula con las series encendidas: apagar «Por cobrar» deja
  // que la recaudación ocupe todo el alto en vez de quedarse achatada.
  /* Con el año todavía sin datos no hay nada que escalar: un máximo de cero
     dejaría la rejilla sin líneas y el trazado en blanco. */
  const maximo = Math.max(0, ...activas.flatMap(id => valores[id]))
  const { techo, lineas } = rejilla(maximo)
  /* Todo en cero: se deja la base sola. La rejilla de 0 a 1 que sale de un
     máximo nulo pintaba «1» en el eje y una línea plana, como si hubiera una
     serie que mide nada; lo honesto es decir que no hay datos. */
  const hayTrazo = maximo > 0
  const hayAlgo = SERIES.some(serie => valores[serie.id].some(v => v > 0))

  /** Series dibujadas, en el orden de la leyenda. */
  const dibujadas = SERIES.filter(s => activas.includes(s.id))

  /** Una serie no se puede apagar si es la última encendida. */
  function alternar(id: SerieId) {
    setActivas(previas =>
      previas.includes(id)
        ? previas.length === 1
          ? previas
          : previas.filter(s => s !== id)
        : [...previas, id]
    )
  }

  /** Posición horizontal del punto `i`, en porcentaje del área de trazado. */
  const equis = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100)
  /** Posición vertical de un valor, en porcentaje: el 0 va abajo. */
  const ye = (valor: number) => 100 - (valor / techo) * 100

  /** El eje X se descarga cuando hay muchos puntos: se rotula uno de cada k. */
  const saltoX = Math.ceil(n / 14)

  function mover(e: React.PointerEvent<HTMLDivElement>) {
    const caja = e.currentTarget.getBoundingClientRect()
    const t = (e.clientX - caja.left) / caja.width
    setIndice(Math.min(Math.max(Math.round(t * (n - 1)), 0), n - 1))
  }

  function teclado(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setIndice(i => {
      const base = i ?? 0
      return Math.min(Math.max(base + (e.key === 'ArrowRight' ? 1 : -1), 0), n - 1)
    })
  }

  // El globo se cuelga de la primera serie encendida y salta debajo del punto
  // cuando la curva va tan alta que no le quedaría sitio arriba.
  const anclaY = indice === null ? 0 : ye(valores[dibujadas[0].id][indice])
  const globoArriba = anclaY > 34

  return (
    <section aria-label="Resumen de pagos" className="rounded-[14px] bg-surface p-[18px]">
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-5 text-on-surface">Resumen de pagos</h2>
          <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">
            Recaudación y deuda del año lectivo, mes a mes.
          </p>
        </div>

        <MenuOpciones
          etiqueta="el resumen de pagos"
          opciones={[
            { icono: Download, label: 'Descargar PNG', onClick: () => void descargarPng() },
            {
              icono: FileSpreadsheet,
              label: 'Exportar datos',
              onClick: () => void exportar('excel', informeRecaudacion(puntos)),
            },
            { icono: RefreshCw, label: 'Actualizar', onClick: recargar },
          ]}
        />
      </div>

      {falloExportar && (
        <p role="alert" className="mt-1 text-[11px] font-medium text-error">
          {falloExportar}
        </p>
      )}

      <EstadoCarga cargando={cargando} error={error} recargar={recargar} que="la recaudación" />

      {/* Leyenda: cada serie es un interruptor */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {SERIES.map(serie => {
          const activa = activas.includes(serie.id)
          return (
            <button
              key={serie.id}
              type="button"
              onClick={() => alternar(serie.id)}
              aria-pressed={activa}
              className={`flex h-[30px] items-center gap-2 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                activa
                  ? 'border-outline-variant bg-surface-container text-on-surface'
                  : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${serie.punto} ${activa ? '' : 'opacity-40'}`}
              />
              {serie.label}
            </button>
          )
        })}
      </div>

      {/* Trazado */}
      <div className="relative mt-5" style={{ height: ALTO }}>
        {/* Rejilla, con el mismo rótulo a izquierda y derecha */}
        {(hayTrazo ? lineas : [0]).map(valor => (
          <div
            key={valor}
            className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-3"
            style={{ top: `${ye(valor)}%` }}
          >
            <span className="w-10 shrink-0 text-right text-[10px] font-medium tabular-nums leading-none text-on-surface-variant">
              {eje(valor)}
            </span>
            <div
              className={`h-px flex-1 ${valor === 0 ? 'bg-outline-variant' : 'bg-outline-variant/55'}`}
            />
            <span className="w-10 shrink-0 text-[10px] font-medium tabular-nums leading-none text-on-surface-variant">
              {eje(valor)}
            </span>
          </div>
        ))}

        {/* Área de trazado: curvas, puntos, cursor y globo */}
        <div
          role="img"
          tabIndex={0}
          aria-label="Pagos mes a mes. Usá las flechas para recorrer el año."
          onPointerMove={mover}
          onPointerLeave={() => setIndice(null)}
          onKeyDown={teclado}
          onBlur={() => setIndice(null)}
          className="absolute inset-y-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          style={{ left: EJE, right: EJE }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
            className={`absolute inset-0 h-full w-full overflow-visible ${hayTrazo ? '' : 'hidden'}`}
          >
            {dibujadas.map(serie => {
              const linea = valores[serie.id].map((v, i) => `${equis(i)} ${ye(v)}`).join(' L ')
              return (
                <g key={serie.id}>
                  {/* El relleno solo acompaña cuando hay una serie sola: con
                      varias encima, las áreas se enturbian entre sí. */}
                  {dibujadas.length === 1 && (
                    <path
                      d={`M ${linea} L 100 100 L 0 100 Z`}
                      stroke="none"
                      className={serie.relleno}
                    />
                  )}
                  <path
                    d={`M ${linea}`}
                    fill="none"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className={serie.trazo}
                  />
                </g>
              )
            })}
          </svg>

          {/* Puntos: todos cuando el periodo es corto; si no, solo el señalado */}
          {hayTrazo &&
            dibujadas.map(serie =>
              valores[serie.id].map((valor, i) =>
                n <= 14 || i === indice ? (
                  <span
                    key={`${serie.id}-${i}`}
                    className={`pointer-events-none absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] bg-surface transition-transform ${
                      serie.borde
                    } ${i === indice ? 'scale-[1.35]' : ''}`}
                    style={{ left: `${equis(i)}%`, top: `${ye(valor)}%` }}
                  />
                ) : null
              )
            )}

          {/* Cursor vertical del punto señalado */}
          {indice !== null && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 w-px bg-outline-variant"
              style={{ left: `${equis(indice)}%` }}
            />
          )}

          {/* Globo con el detalle del punto */}
          {indice !== null && (
            <div
              className={`pointer-events-none absolute z-10 min-w-[150px] -translate-x-1/2 rounded-[10px] border border-outline-variant bg-surface p-2.5 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.25)] ${
                globoArriba ? '-translate-y-full' : ''
              }`}
              style={{
                left: `${Math.min(Math.max(equis(indice), 16), 84)}%`,
                top: `calc(${anclaY}% ${globoArriba ? '- 12px' : '+ 12px'})`,
              }}
            >
              <p className="text-[11px] font-semibold text-on-surface">{etiquetas[indice]}</p>
              <ul className="mt-1.5 space-y-1">
                {dibujadas.map(serie => (
                  <li
                    key={serie.id}
                    className="flex items-center gap-2 whitespace-nowrap text-[11px]"
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${serie.punto}`} />
                    <span className="text-on-surface-variant">{serie.label}</span>
                    <span className="ml-auto font-semibold tabular-nums text-on-surface">
                      {soles(valores[serie.id][indice])}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {!hayTrazo && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
            <p className="text-[13px] font-semibold text-on-surface">
              {hayAlgo ? 'Nada en las series elegidas' : 'Sin cobros ni deudas en el año'}
            </p>
            <p className="mt-1 max-w-[320px] text-[11px] font-medium leading-4 text-on-surface-variant">
              {hayAlgo
                ? 'Encendé otra serie en la leyenda para ver sus meses.'
                : 'El gráfico se llena con el primer pago registrado o con los cargos que genera una matrícula.'}
            </p>
          </div>
        )}
      </div>

      {/* Eje X, con cada rótulo bajo su punto */}
      <div className="relative mt-2 h-4" style={{ marginLeft: EJE, marginRight: EJE }}>
        {etiquetas.map((etiqueta, i) =>
          i % saltoX === 0 ? (
            <span
              key={etiqueta}
              className="absolute -translate-x-1/2 text-[10px] font-medium tabular-nums text-on-surface-variant"
              style={{ left: `${equis(i)}%` }}
            >
              {etiqueta}
            </span>
          ) : null
        )}
      </div>
    </section>
  )
}
