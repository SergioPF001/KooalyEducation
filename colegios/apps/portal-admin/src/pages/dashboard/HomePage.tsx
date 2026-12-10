import { useRef, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Ellipsis,
  Banknote,
  HandCoins,
  TriangleAlert,
  Percent,
  Coins,
  Users,
  Grid2x2,
  ChevronRight,
  Download,
  TrendingUp,
  TrendingDown,
  Minus,
  ChartColumn,
  type LucideIcon,
} from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import AvatarPersona from '../../components/ui/AvatarPersona'
import AulaWorkspace from '../../components/aulas/AulaWorkspace'
import {
  BarrasEsqueleto,
  FilasCuentasEsqueleto,
  IndicadoresEsqueleto,
  OcupacionEsqueleto,
  TotalRolEsqueleto,
} from '../../components/esqueletos/Tablero'
import { api, EstadoCarga, useRefrescoVisible, TITULO_PAGINA } from '@kooaly/api'
import { soles, useAulas, useCuenta, useDirectorio, useRecaudacion, useTablero } from '../../datos'
import { SERIES } from '../../data/pensiones'

/* El icono y el enlace de cada indicador son decisión de interfaz, no un dato
   del backend: el tablero devuelve cifras, no rutas de este portal. */
const ADORNO_KPI: { icono: LucideIcon; href: string }[] = [
  { icono: Banknote, href: '/reportes' },
  { icono: HandCoins, href: '/pagos' },
  { icono: TriangleAlert, href: '/pagos' },
  { icono: Percent, href: '/reportes' },
  { icono: Coins, href: '/pagos' },
]
import { BOTON_ICONO_FANTASMA, BOTON_SECUNDARIO } from '../../components/ui/boton'
import { useExportar } from '../../components/exportar/useExportar'
import { informeAulas, informeDirectorio } from '../../components/exportar/informes'

/* ────────────────────────────────────────────────────────────
   Estilos compartidos — dashboard estilo minimal: tarjetas de
   14px de radio, sombra suave y tipografía compacta.

   Las tarjetas no llevan borde: se despegan del lienzo solo por
   su fondo y la sombra, así el tablero se lee como una hoja
   continua y no como una rejilla de cajas.
   ──────────────────────────────────────────────────────────── */

const CARD = 'rounded-[14px] bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.03)]'
const CARD_HOVER =
  'transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)]'

/** Rótulo de tarjeta: 11px, medium, gris. */
const CARD_LABEL = 'text-[11px] font-medium leading-4 text-on-surface-variant'
/** Cifra principal: 30px bold, figuras proporcionales. */
const METRIC = 'text-[30px] font-bold leading-[1.15] text-on-surface'

/** Aulas — ocupación por nivel (rampa ordinal: claro→oscuro). */

/* ────────────────────────────────────────────────────────────
   Página
   ──────────────────────────────────────────────────────────── */

export default function HomePage() {
  const { nombre: nombrePila } = useCuenta()
  const { kpis, tablero, cargando, error, recargar } = useTablero()

  /* `useTablero` arma los cinco indicadores siempre, con ceros mientras no
     llega nada: sin esta guarda el tablero abre enseñando «S/ 0.00» como si
     fuera la recaudación del mes. Se pregunta por `tablero`, que es el dato
     crudo, y no por los indicadores, que nunca faltan. */
  const primeraCarga = cargando && tablero === null

  return (
    <AppShell title="Inicio" bare>
      <div className="w-full space-y-[18px] p-6">
        {/* Encabezado */}
        <header className="min-w-0">
          <h1 className={TITULO_PAGINA}>
            Bienvenido, {nombrePila}
          </h1>
          <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
            Resumen de aulas, cursos, usuarios, tesorería y comunicación
          </p>
        </header>

        <EstadoCarga
          cargando={cargando && !primeraCarga}
          error={error}
          recargar={recargar}
          que="el tablero"
        />

        {/* ── Tesorería: indicadores del mes ── */}
        {primeraCarga ? (
          <IndicadoresEsqueleto cuantos={kpis.length} />
        ) : (
          <section
            aria-label="Tesorería"
            className="grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
          >
            {kpis.map((kpi, i) => (
              <StatTile
                key={kpi.label}
                {...kpi}
                icono={ADORNO_KPI[i].icono}
                href={ADORNO_KPI[i].href}
              />
            ))}
          </section>
        )}

        {/* ── Usuarios · Tesorería · Aulas ──
            Con dos columnas, Aulas baja sola y ocupa el ancho entero en lugar
            de dejar media fila vacía. */}
        <section className="grid gap-[18px] lg:grid-cols-2 xl:grid-cols-3">
          <UsuariosCard />
          <TesoreriaCard />
          <div className="flex lg:col-span-2 xl:col-span-1 [&>*]:flex-1">
            <AulasCard />
          </div>
        </section>

        {/* ── Aulas ── */}
        <AulasSection />
      </div>
    </AppShell>
  )
}

/* ────────────────────────────────────────────────────────────
   KPI — tarjeta de estadística
   ──────────────────────────────────────────────────────────── */

interface PropsStatTile {
  label: string
  valor: string
  vs: string
  delta: string
  tendencia: 'sube' | 'baja' | 'igual'
  buena: boolean
  icono: LucideIcon
  href: string
}

function StatTile({
  label,
  valor,
  vs,
  delta,
  tendencia,
  buena,
  icono: Icono,
  href,
}: PropsStatTile) {
  const Tendencia = tendencia === 'sube' ? TrendingUp : tendencia === 'baja' ? TrendingDown : Minus
  const tono =
    tendencia === 'igual' ? 'text-on-surface-variant' : buena ? 'text-tertiary' : 'text-error'

  return (
    <article className={`${CARD} ${CARD_HOVER} flex flex-col p-[18px]`}>
      <div className="flex items-center gap-2.5">
        <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
        <p className={CARD_LABEL}>{label}</p>
      </div>

      <p className={`mt-3.5 ${METRIC}`}>{valor}</p>
      <p className="mt-1 text-xs font-normal text-on-surface-variant">{vs}</p>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant pt-3">
        {/* Sin nada que comparar no hay tendencia: una raya sola se leería
            como «igual que el mes pasado». */}
        <span className={`flex items-center gap-1 text-xs font-semibold ${tono}`}>
          {delta && <Tendencia size={14} strokeWidth={2} />}
          {delta}
        </span>
        <Link to={href} className="text-xs font-semibold text-primary hover:underline">
          Ver más
        </Link>
      </div>
    </article>
  )
}

/* ────────────────────────────────────────────────────────────
   Tooltip compartido de los gráficos
   ──────────────────────────────────────────────────────────── */

/** Un renglón del desglose: una serie de una barra apilada. */
type FilaTip = { etiqueta: string; valor: string; punto: string }

type TipState = {
  x: number
  y: number
  titulo: string
  valor: string
  filas?: FilaTip[]
} | null

/** Posiciona el tooltip dentro del contenedor `ref` (position: relative). */
function useTip() {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<TipState>(null)

  const move = (e: React.PointerEvent, titulo: string, valor: string, filas?: FilaTip[]) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, titulo, valor, filas })
  }

  /** Variante para foco de teclado: ancla al centro superior del elemento. */
  const showAt = (el: Element, titulo: string, valor: string, filas?: FilaTip[]) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const b = el.getBoundingClientRect()
    setTip({
      x: b.left + b.width / 2 - r.left,
      y: b.top - r.top,
      titulo,
      valor,
      filas,
    })
  }

  const hide = () => setTip(null)
  return { ref, tip, move, showAt, hide }
}

function Tip({ tip }: { tip: TipState }) {
  if (!tip) return null
  return (
    <div
      style={{ left: tip.x, top: tip.y - 10 }}
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-[10px] bg-inverse-surface px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
    >
      {/* El valor manda; el rótulo acompaña */}
      <p className="whitespace-nowrap text-xs font-bold text-inverse-on-surface">{tip.valor}</p>
      <p className="whitespace-nowrap text-[10px] font-medium text-inverse-on-surface/70">
        {tip.titulo}
      </p>
      {tip.filas && (
        <div className="mt-1.5 space-y-1 border-t border-inverse-on-surface/15 pt-1.5">
          {tip.filas.map(f => (
            <p
              key={f.etiqueta}
              className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-inverse-on-surface/80"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${f.punto}`} />
              {f.etiqueta}
              <span className="ml-auto pl-4 font-semibold tabular-nums text-inverse-on-surface">
                {f.valor}
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Piezas comunes de tarjeta de gráfico
   ──────────────────────────────────────────────────────────── */

function CardHeader({ icono: Icono, titulo }: { icono: LucideIcon; titulo: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
        <h2 className="text-[15px] font-semibold leading-5 text-on-surface">{titulo}</h2>
      </div>
      <button type="button" aria-label="Más opciones" className={BOTON_ICONO_FANTASMA}>
        <Ellipsis size={16} strokeWidth={1.75} />
      </button>
    </div>
  )
}

function CardFooter({
  href,
  texto,
  extra,
  onDescargar,
  descargando = false,
}: {
  href: string
  texto: string
  extra?: React.ReactNode
  /** Descarga el listado de la tarjeta; sin esto no se ofrece el botón. */
  onDescargar?: () => void
  descargando?: boolean
}) {
  return (
    <div className="mt-auto flex items-center justify-between gap-2 border-t border-outline-variant pt-3.5">
      <Link
        to={href}
        className="flex items-center gap-1 text-[13px] font-medium text-on-surface transition-colors hover:text-primary"
      >
        {texto}
        <ChevronRight size={14} strokeWidth={2} />
      </Link>
      {extra ??
        (onDescargar && (
          <button
            type="button"
            onClick={onDescargar}
            disabled={descargando}
            className="flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline disabled:opacity-60"
          >
            <Download size={14} strokeWidth={1.75} />
            {descargando ? 'Generando…' : 'Descargar'}
          </button>
        ))}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Usuarios — listado de cuentas por rol
   ──────────────────────────────────────────────────────────── */

function UsuariosCard() {
  const { grupos: gruposUsuarios, cargando } = useDirectorio()
  const { exportar, ocupado, error: falloExportar } = useExportar()
  const [rol, setRol] = useState('Alumnos')
  const indiceRol = Math.max(
    gruposUsuarios.findIndex(g => g.rol === rol),
    0
  )
  const grupo = gruposUsuarios[indiceRol]

  /* Los tres grupos existen siempre —los arma el hook—, con total 0 y sin
     cuentas mientras no llega el directorio. */
  const primeraCarga = cargando && grupo.cuentas.length === 0

  return (
    <article className={`${CARD} ${CARD_HOVER} flex flex-col p-[18px]`}>
      <CardHeader icono={Users} titulo="Usuarios" />

      {/* Selector de rol: misma píldora animada que Cuentas y Pagos.
          Las tres columnas miden lo mismo, así el fondo se desliza justo. */}
      <div
        role="tablist"
        aria-label="Tipo de usuario"
        className="relative mt-4 grid w-fit grid-cols-3 items-center rounded-full border border-outline-variant bg-surface-container p-[3px]"
      >
        <span
          aria-hidden
          style={{ transform: `translateX(${indiceRol * 100}%)` }}
          className="absolute inset-y-[3px] left-[3px] w-[calc((100%-6px)/3)] rounded-full border border-outline-variant bg-surface shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.28,0.64,1)] motion-reduce:transition-none"
        />

        {gruposUsuarios.map(g => (
          <button
            key={g.rol}
            type="button"
            role="tab"
            aria-selected={rol === g.rol}
            onClick={() => setRol(g.rol)}
            className={`relative z-10 flex h-[26px] items-center justify-center rounded-[7px] px-3 text-xs font-medium transition-colors duration-200 ${
              rol === g.rol ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {g.rol}
          </button>
        ))}
      </div>

      {/* Total del rol seleccionado. Mientras carga, el total es «0» y el
          listado está vacío: enseñar ese cero sería afirmar que el colegio no
          tiene alumnos, así que se cubre con su hueco. */}
      {primeraCarga ? (
        <TotalRolEsqueleto />
      ) : (
        <div className="mt-4 flex items-baseline gap-2">
          <p className="text-lg font-bold leading-6 text-on-surface">{grupo.total}</p>
          <p className={CARD_LABEL}>{grupo.resumen}</p>
          <span
            className={`ml-auto text-[11px] font-semibold ${
              grupo.delta.startsWith('+') ? 'text-tertiary' : 'text-on-surface-variant'
            }`}
          >
            {grupo.delta}
          </span>
        </div>
      )}

      {/* Cabecera del listado */}
      <div className="mt-3 flex items-center gap-3 border-b border-outline-variant pb-2">
        <span className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
          Cuenta
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
          {grupo.metaLabel}
        </span>
      </div>

      {/* Cuentas */}
      {primeraCarga ? (
        <FilasCuentasEsqueleto />
      ) : (
        <ul className="mb-4">
          {grupo.cuentas.map(c => (
            <li key={c.usuarioId} className="border-b border-outline-variant/60 last:border-b-0">
              {/* Cada fila abre su cuenta, no el listado de su rol. */}
              <Link
                to={`/cuentas/${c.usuarioId}`}
                aria-label={`Abrir la cuenta de ${c.nombre}`}
                className="flex items-center gap-3 rounded-[10px] px-1.5 py-2.5 transition-colors hover:bg-surface-container-low"
              >
                <AvatarPersona nombre={c.nombre} avatarUrl={c.avatarUrl} tam={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium leading-5 text-on-surface">
                    {c.nombre}
                  </p>
                  <p className="truncate text-[11px] font-medium leading-4 text-on-surface-variant">
                    {c.email}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-on-surface-variant">
                  {c.meta}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {falloExportar && (
        <p role="alert" className="pt-2 text-[11px] font-medium text-error">
          {falloExportar}
        </p>
      )}
      <CardFooter
        href={grupo.href}
        texto={`Ver ${grupo.rol.toLowerCase()}`}
        descargando={ocupado !== null}
        onDescargar={() =>
          /* La tarjeta muestra cinco; el archivo lleva el directorio entero. */
          void exportar('excel', async () => {
            const rol = grupo.rol === 'Alumnos' ? 'alumno' : grupo.rol === 'Profesores' ? 'docente' : 'apoderado'
            const pagina = await api.directorio(rol, 100_000)
            return informeDirectorio(grupo.rol, pagina.cuentas)
          })
        }
      />
    </article>
  )
}

/* ────────────────────────────────────────────────────────────
   Tesorería — lo cobrado, lo por cobrar y lo vencido, mes a mes
   ──────────────────────────────────────────────────────────── */

const MES_LARGO = [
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

/** Alto del área de barras, en píxeles. */
const ALTO_BARRAS = 168

/**
 * Techo redondo del eje, con pasos finos: saltar de 5 a 10 dejaba media
 * gráfica vacía con un mes de S/ 5,300. Todos son pares, así la mitad —la
 * línea del medio— también da una cifra redonda.
 */
function techo(maximo: number) {
  if (maximo <= 0) return 0
  const base = 10 ** Math.floor(Math.log10(maximo))
  return ([1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find(f => f * base >= maximo) ?? 10) * base
}

/** Importe corto para el eje, que no tiene ancho para más: «S/ 12k», «S/ 800». */
function solesCorto(monto: number) {
  if (monto < 1000) return `S/ ${Math.round(monto)}`
  const miles = monto / 1000
  return `S/ ${Number.isInteger(miles) ? miles : miles.toFixed(1)}k`
}

/**
 * La tarjeta de tesorería: una barra por mes del año lectivo, apilada con lo
 * recaudado, lo que vence ese mes y sigue pendiente, y lo vencido.
 *
 * Sale de la misma serie que el gráfico de Pagos —`useRecaudacion`—, así que
 * las dos pantallas no pueden contar cosas distintas. Sin cobros ni cargos
 * no se inventa nada: la rejilla queda vacía y la tarjeta lo dice.
 */
function TesoreriaCard() {
  const { puntos, cargando, refrescando } = useRecaudacion()
  /* Un pago registrado en Pagos relee la serie: el gris va sobre el gráfico
     y nada más, la cabecera y el pie se quedan. */
  const releyendo = useRefrescoVisible(refrescando)
  const { ref, tip, move, showAt, hide } = useTip()

  const totales = SERIES.map(serie => ({
    ...serie,
    total: puntos.reduce((suma, punto) => suma + punto[serie.id], 0),
  }))
  const hayDatos = totales.some(t => t.total > 0)
  const recaudadoAnio = totales.find(t => t.id === 'recaudado')?.total ?? 0
  const maximo = techo(Math.max(0, ...puntos.map(p => p.recaudado + p.pendiente + p.vencido)))

  const anio = puntos[0]?.mes.slice(0, 4) ?? String(new Date().getFullYear())
  const nombreDe = (mes: string) => MES_LARGO[Number(mes.slice(5, 7)) - 1] ?? mes
  const rango =
    puntos.length > 1
      ? `${puntos[0].etiqueta} – ${puntos[puntos.length - 1].etiqueta} ${anio}`
      : anio

  const primeraCarga = cargando && puntos.length === 0

  return (
    <article className={`${CARD} ${CARD_HOVER} flex flex-col p-[18px]`}>
      <CardHeader icono={ChartColumn} titulo="Tesorería" />

      {primeraCarga || releyendo ? (
        <BarrasEsqueleto />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5 py-4">
          {/* Lo recaudado en el año: la cifra que manda */}
          <div className="flex items-baseline gap-2">
            <p className="text-lg font-bold leading-6 tabular-nums text-on-surface">
              {soles(recaudadoAnio)}
            </p>
            <p className={CARD_LABEL}>recaudado en {anio}</p>
          </div>

          <div ref={ref} className="relative">
            <div className="relative" style={{ height: ALTO_BARRAS }}>
              {/* Rejilla: la base y, con datos, la mitad y el techo */}
              {(hayDatos ? [0, 0.5, 1] : [0]).map(f => (
                <div
                  key={f}
                  aria-hidden
                  style={{ bottom: f * ALTO_BARRAS }}
                  className="pointer-events-none absolute inset-x-0 h-px"
                >
                  <span className="absolute left-0 top-0 w-10 -translate-y-1/2 whitespace-nowrap pr-1.5 text-right text-[10px] font-medium tabular-nums text-on-surface-variant">
                    {hayDatos ? solesCorto(maximo * f) : ''}
                  </span>
                  <span
                    className={`absolute inset-y-0 left-11 right-0 ${
                      f === 0 ? 'bg-outline-variant' : 'bg-outline-variant/50'
                    }`}
                  />
                </div>
              ))}

              {/* Una columna por mes; la columna entera es el blanco del
                  puntero, no solo la barra, que puede medir dos píxeles. */}
              <div className="absolute inset-y-0 left-11 right-0 flex gap-1.5">
                {puntos.map(p => {
                  const total = p.recaudado + p.pendiente + p.vencido
                  const segmentos = SERIES.filter(serie => p[serie.id] > 0)
                  const nombre = `${nombreDe(p.mes)} ${p.mes.slice(0, 4)}`
                  const resumen = total > 0 ? `${soles(total)} en el mes` : 'Sin movimientos'
                  const filas =
                    total > 0
                      ? SERIES.map(serie => ({
                          etiqueta: serie.label,
                          valor: soles(p[serie.id]),
                          punto: serie.punto,
                        }))
                      : undefined

                  return (
                    <div
                      key={p.mes}
                      tabIndex={hayDatos ? 0 : -1}
                      aria-label={`${nombre}: ${
                        filas ? filas.map(f => `${f.etiqueta} ${f.valor}`).join(', ') : resumen
                      }`}
                      onPointerMove={hayDatos ? e => move(e, resumen, nombre, filas) : undefined}
                      onPointerLeave={hide}
                      onFocus={e => showAt(e.currentTarget, resumen, nombre, filas)}
                      onBlur={hide}
                      className="group flex flex-1 items-end justify-center rounded-md outline-none focus-visible:bg-surface-container-low hover:bg-surface-container-low/60"
                    >
                      {/* Apilada desde la base: recaudado, por cobrar, vencido.
                          Entre segmentos, 2px del fondo; solo el de arriba
                          lleva la punta redondeada. */}
                      <div className="flex w-full max-w-[18px] flex-col-reverse gap-[2px]">
                        {segmentos.map((serie, i) => (
                          <span
                            key={serie.id}
                            style={{ height: Math.max(2, (p[serie.id] / maximo) * ALTO_BARRAS) }}
                            className={`block w-full ${serie.punto} ${
                              i === segmentos.length - 1 ? 'rounded-t-[4px]' : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              {!hayDatos && (
                <div className="pointer-events-none absolute inset-x-0 bottom-6 top-0 flex flex-col items-center justify-center pl-11 text-center">
                  <p className="text-[13px] font-semibold text-on-surface">
                    Sin cobros ni deudas todavía
                  </p>
                  <p className="mt-1 max-w-[250px] text-[11px] font-medium leading-4 text-on-surface-variant">
                    Las barras se llenan con el primer pago registrado o con los cargos que genera
                    una matrícula.
                  </p>
                </div>
              )}
            </div>

            {/* Meses */}
            <div aria-hidden className="mt-2 flex gap-1.5 pl-11">
              {puntos.map(p => (
                <span
                  key={p.mes}
                  className="flex-1 text-center text-[10px] font-medium text-on-surface-variant"
                >
                  {p.etiqueta}
                </span>
              ))}
            </div>

            <Tip tip={tip} />
          </div>

          {/* Leyenda con el total del año de cada serie */}
          <div className="space-y-0.5">
            {totales.map(t => (
              <p
                key={t.id}
                className="flex items-center gap-1.5 rounded-lg px-1.5 py-[7px] text-xs transition-colors hover:bg-surface-container-low"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${t.punto}`} />
                <span className="font-medium text-on-surface-variant">{t.label}</span>
                <span className="ml-auto font-semibold tabular-nums text-on-surface">
                  {soles(t.total)}
                </span>
              </p>
            ))}
          </div>

          {/* Las mismas cifras en tabla, para quien no ve el gráfico */}
          <table className="sr-only">
            <caption>Tesorería por mes, {anio}</caption>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                {SERIES.map(serie => (
                  <th key={serie.id} scope="col">
                    {serie.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {puntos.map(p => (
                <tr key={p.mes}>
                  <th scope="row">{nombreDe(p.mes)}</th>
                  {SERIES.map(serie => (
                    <td key={serie.id}>{soles(p[serie.id])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CardFooter
        href="/pagos"
        texto="Ver pagos"
        extra={<span className="text-[11px] font-medium text-on-surface-variant">{rango}</span>}
      />
    </article>
  )
}

/* ────────────────────────────────────────────────────────────
   Aulas — anillos de ocupación por nivel
   ──────────────────────────────────────────────────────────── */

/** Los tres anillos del gráfico, uno por nivel. */
const ANILLOS = [
  { r: 74, stroke: 'stroke-ring-1', dot: 'bg-ring-1' },
  { r: 58, stroke: 'stroke-ring-2', dot: 'bg-ring-2' },
  { r: 42, stroke: 'stroke-ring-3', dot: 'bg-ring-3' },
]

function AulasCard() {
  const { aulas, cargando } = useAulas()
  const { exportar, ocupado, error: falloExportar } = useExportar()

  /* La ocupación por nivel se agrega aquí y no en el backend: el tablero ya
     devuelve la media global, y pedir un segundo endpoint para el desglose de
     tres filas costaría más que sumarlas con las aulas que ya tenemos. */
  const niveles = useMemo(() => {
    const porNivel = new Map<string, { plazas: number; ocupadas: number; aulas: number }>()

    for (const aula of aulas) {
      const actual = porNivel.get(aula.nivelNombre) ?? {
        plazas: 0,
        ocupadas: 0,
        aulas: 0,
      }
      actual.plazas += aula.cupo
      actual.ocupadas += aula.matriculados
      actual.aulas += 1
      porNivel.set(aula.nivelNombre, actual)
    }

    return [...porNivel.entries()].map(([nivel, d], i) => ({
      nivel,
      pct: d.plazas ? Math.round((d.ocupadas / d.plazas) * 100) : 0,
      aulas: d.aulas,
      ...ANILLOS[i % ANILLOS.length],
    }))
  }, [aulas])

  const plazas = aulas.reduce((total, a) => total + a.cupo, 0)
  const ocupadas = aulas.reduce((total, a) => total + a.matriculados, 0)
  const ocupacionMedia = plazas ? Math.round((ocupadas / plazas) * 100) : 0

  const { ref, tip, move, showAt, hide } = useTip()

  return (
    <article className={`${CARD} ${CARD_HOVER} flex flex-col p-[18px]`}>
      <CardHeader icono={Grid2x2} titulo="Aulas" />

      {/* El gráfico y su leyenda se reparten el alto libre de la tarjeta —la
          fila la estira la tarjeta más alta— y quedan centrados, en lugar de
          amontonarse arriba y dejar el hueco sobre el pie. */}
      {cargando && aulas.length === 0 && <OcupacionEsqueleto />}

      <div
        className={`flex min-h-0 flex-1 flex-col justify-center gap-6 py-5 ${
          cargando && aulas.length === 0 ? 'hidden' : ''
        }`}
      >
        {/* Anillos concéntricos */}
        <div ref={ref} className="relative mx-auto w-full max-w-[252px]">
          <svg
            viewBox="0 0 176 176"
            className="w-full"
            role="img"
            aria-label={`Ocupación media de aulas: ${ocupacionMedia}%`}
          >
            {niveles.map(n => {
              const c = 2 * Math.PI * n.r
              return (
                <g key={n.nivel}>
                  {/* Pista: paso claro de la misma rampa */}
                  <circle
                    cx="88"
                    cy="88"
                    r={n.r}
                    fill="none"
                    strokeWidth="11"
                    className={`${n.stroke} opacity-[0.16]`}
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r={n.r}
                    fill="none"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={`${(c * n.pct) / 100} ${c}`}
                    transform="rotate(-90 88 88)"
                    tabIndex={0}
                    aria-label={`${n.nivel}: ${n.pct}% de ocupación en ${n.aulas} aulas`}
                    className={`${n.stroke} cursor-pointer outline-none`}
                    onPointerMove={e =>
                      move(e, `${n.nivel} · ${n.aulas} aulas`, `${n.pct}% ocupación`)
                    }
                    onPointerLeave={hide}
                    onFocus={e =>
                      showAt(
                        e.currentTarget,
                        `${n.nivel} · ${n.aulas} aulas`,
                        `${n.pct}% ocupación`
                      )
                    }
                    onBlur={hide}
                  />
                </g>
              )
            })}
          </svg>
          {/* Cifra central */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className={METRIC}>{ocupacionMedia}%</p>
            <p className={CARD_LABEL}>Ocupación</p>
          </div>
          <Tip tip={tip} />
        </div>

        {/* Leyenda con valores explícitos */}
        <div className="space-y-0.5">
          {niveles.map(n => (
            <p
              key={n.nivel}
              className="flex items-center gap-1.5 rounded-lg px-1.5 py-[7px] text-xs transition-colors hover:bg-surface-container-low"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${n.dot}`} />
              <span className="font-medium text-on-surface-variant">{n.nivel}</span>
              <span className="text-on-surface-variant/60">· {n.aulas} aulas</span>
              <span className="ml-auto font-semibold tabular-nums text-on-surface">{n.pct}%</span>
            </p>
          ))}
        </div>
      </div>

      {falloExportar && (
        <p role="alert" className="pt-2 text-[11px] font-medium text-error">
          {falloExportar}
        </p>
      )}
      <CardFooter
        href="/aulas"
        texto="Ver aulas"
        descargando={ocupado !== null}
        onDescargar={() =>
          void exportar(
            'excel',
            informeAulas(
              aulas.map(a => ({
                nombre: `${a.gradoNombre} ${a.letra}`,
                nivel: a.nivelNombre,
                turno: a.turno,
                tutor: a.tutorNombre ?? 'Sin tutor',
                cupo: a.cupo,
                matriculados: a.matriculados,
              }))
            )
          )
        }
      />
    </article>
  )
}

/* ────────────────────────────────────────────────────────────
   Aulas — el rail de aulas a la izquierda, y sus cursos y su
   nómina al lado
   ──────────────────────────────────────────────────────────── */

function AulasSection() {
  return (
    <section aria-label="Aulas" className={`${CARD} p-[18px]`}>
      {/* Encabezado de la sección */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Grid2x2 size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
          <h2 className="truncate text-[15px] font-semibold leading-5 text-on-surface">Aulas</h2>
        </div>

        <Link to="/aulas" className={BOTON_SECUNDARIO}>
          Ver todas las aulas
          <ChevronRight size={14} strokeWidth={2} />
        </Link>
      </div>

      <AulaWorkspace />
    </section>
  )
}
