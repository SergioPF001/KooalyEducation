import { useMemo, useState } from 'react'
import {
  CalendarClock,
  CalendarDays,
  CircleCheck,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Receipt,
  Search,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { MenuOpciones } from '../ui/explorador'
import PillOpciones from '../ui/PillOpciones'
import SelectMenu from '../ui/SelectMenu'
import {
  FILTROS_PAGO,
  MES3,
  aniosDe,
  porAnio,
  porMes,
  resumenDe,
  soles,
  tonoCuota,
  type AlumnoReporte,
  type EstadoCuota,
  type Pago,
} from '../../data/reportes'
import { usePagosDeAlumno } from '../../datos'
import { useExportar } from '../exportar/useExportar'
import { estadoDeCuenta, reporteDeAlumno } from '../exportar/alumno'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'
import { api, mensajeAmable } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Columna derecha del reporte: el resumen de lo pagado, el
   historial completo desde que el alumno se incorporó y los
   comprobantes que se le emitieron. Todo cuelga de la misma
   lista de cuotas; cada pestaña la mira de otra manera.

   El alto lo fija la ficha de la izquierda: lo que sobra se
   desplaza dentro de la pestaña y lo que falta se completa con
   filas vacías, así la cuadrícula se dibuja entera y cambiar de
   pestaña no mueve la página.
   ──────────────────────────────────────────────────────────── */

export type Pestana = 'resumen' | 'historial' | 'comprobantes'

const PESTANAS: { id: Pestana; label: string; icono: LucideIcon }[] = [
  { id: 'resumen', label: 'Resumen', icono: Wallet },
  { id: 'historial', label: 'Historial', icono: History },
  { id: 'comprobantes', label: 'Comprobantes', icono: Receipt },
]

/** Medidas de las piezas del panel; con ellas se saca cuántas filas entran. */
const ALTO_FILA = 42
const ALTO_CABECERA = 57
const ALTO_BARRA = 59
const ALTO_ENCABEZADOS = 38
const ALTO_PIE = 55
/** Alto de reserva mientras la ficha todavía no se midió. */
const ALTO_MINIMO = 620

const th =
  'sticky top-0 z-10 border-b border-outline-variant bg-surface px-3 text-left text-[11px] font-semibold text-on-surface-variant'
const td = 'border-b border-outline-variant/60 px-3 text-xs'

/** Filas que entran en el hueco que queda para la tabla. */
function filasQueEntran(disponible: number) {
  return Math.max(Math.floor(disponible / ALTO_FILA), 1)
}

export default function PanelPagosAlumno({
  alumno,
  alto,
  vista = 'resumen',
  estado = 'todos',
}: {
  alumno: AlumnoReporte
  /** Alto de la ficha; el panel lo copia para que las dos columnas midan igual. */
  alto: number
  /** Pestaña con la que abre; llega de quien enlazó el reporte. */
  vista?: Pestana
  /** Estado con el que arranca el filtro del historial. */
  estado?: 'todos' | EstadoCuota
}) {
  const [pestana, setPestana] = useState<Pestana>(vista)

  const { cuotas: pagos, pagos: pagosRecibidos } = usePagosDeAlumno(alumno.matriculaId)
  const { exportar, ocupado: exportando, error: falloExportar } = useExportar()
  const resumen = resumenDe(pagos)
  const total = Math.max(alto, ALTO_MINIMO)
  /* Los comprobantes salen del historial de pagos, no de las cuotas. Un solo
     pago puede cancelar dos conceptos y en la tabla debe figurar una boleta,
     no dos renglones que descargan el mismo documento. */
  const comprobantes: Pago[] = pagosRecibidos
    .filter(pago => pago.comprobante && pago.comprobanteId)
    .map(pago => {
      const fecha = new Date(pago.pagadoEn)
      return {
        id: pago.id,
        concepto: pago.concepto,
        periodo: '—',
        vence: '—',
        pagadoEl: fecha.toLocaleDateString('es-PE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        medio: pago.medio,
        comprobante: pago.comprobante,
        comprobanteId: pago.comprobanteId,
        monto: pago.monto,
        estado: 'Pagado',
        anio: fecha.getFullYear(),
        mes: fecha.getMonth(),
        orden: fecha.getTime(),
      }
    })

  return (
    <div
      style={{ height: total }}
      className="flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-surface"
    >
      {/* Pestañas y exportación */}
      <header
        style={{ height: ALTO_CABECERA }}
        className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-4"
      >
        <nav aria-label="Secciones del reporte" className="flex items-center gap-1.5">
          {PESTANAS.map(({ id, label, icono: Icono }) => {
            const activa = id === pestana
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPestana(id)}
                aria-pressed={activa}
                className={`flex h-[30px] items-center gap-2 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                  activa
                    ? 'border-outline-variant bg-surface-container text-on-surface'
                    : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <Icono size={14} strokeWidth={1.75} className="shrink-0" />
                {label}
              </button>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {falloExportar && (
            <span role="alert" className="max-w-[220px] text-[11px] font-medium leading-4 text-error">
              {falloExportar}
            </span>
          )}
          <button
            type="button"
            onClick={() => void exportar('pdf', () => reporteDeAlumno(alumno))}
            disabled={exportando !== null}
            className={BOTON_SECUNDARIO}
          >
            <Download size={14} strokeWidth={1.75} />
            {exportando ? 'Generando…' : 'Exportar reporte'}
          </button>

          <MenuOpciones
            etiqueta="el reporte del alumno"
            tamano={15}
            opciones={[
              {
                icono: FileText,
                label: 'Descargar PDF',
                onClick: () => void exportar('pdf', () => reporteDeAlumno(alumno)),
              },
              {
                icono: FileSpreadsheet,
                label: 'Descargar Excel',
                onClick: () => void exportar('excel', () => reporteDeAlumno(alumno)),
              },
              {
                icono: Receipt,
                label: 'Estado de cuenta',
                onClick: () => void exportar('pdf', () => estadoDeCuenta(alumno)),
              },
            ]}
          />
        </div>
      </header>

      {pestana === 'resumen' && <Resumen alumno={alumno} pagos={pagos} resumen={resumen} />}

      {pestana === 'historial' && (
        <Historial
          pagos={pagos}
          estadoInicial={estado}
          filas={filasQueEntran(total - ALTO_CABECERA - ALTO_BARRA - ALTO_ENCABEZADOS - ALTO_PIE)}
        />
      )}

      {pestana === 'comprobantes' && (
        <Comprobantes
          pagos={comprobantes}
          filas={filasQueEntran(total - ALTO_CABECERA - ALTO_BARRA - ALTO_ENCABEZADOS)}
        />
      )}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Resumen
   ──────────────────────────────────────────────────────────── */

function Resumen({
  alumno,
  pagos,
  resumen,
}: {
  alumno: AlumnoReporte
  pagos: Pago[]
  resumen: ReturnType<typeof resumenDe>
}) {
  const anios = porAnio(pagos)
  const mejorAnio = Math.max(...anios.map(a => a.pagado), 1)
  const ultimos = pagos.filter(p => p.estado === 'Pagado').slice(0, 5)

  const disponibles = aniosDe(pagos)
  /* Al abrir Resumen todavía no llegó el historial. No se guarda el primer
     `undefined` como selección: se deriva el año más reciente al llegar los
     datos, sin obligar a visitar Historial para remontar el componente. */
  const [anioElegido, setAnioElegido] = useState<number | null>(null)
  const anio = anioElegido !== null && disponibles.includes(anioElegido)
    ? anioElegido
    : (disponibles[0] ?? null)
  const meses = anio === null ? [] : porMes(pagos, anio)

  return (
    <div className="min-h-0 flex-1 space-y-[18px] overflow-y-auto p-[18px]">
      {/* Las tres tarjetas del estado de cuenta */}
      <div className="grid gap-[18px] sm:grid-cols-3">
        <Tarjeta
          icono={CircleCheck}
          tono="text-tertiary"
          etiqueta="Pagado"
          valor={soles(resumen.pagado)}
          nota={`${resumen.cuotasPagadas} de ${alumno.emitidas} cuotas emitidas`}
        />
        <Tarjeta
          icono={TriangleAlert}
          tono={resumen.pendiente > 0 ? 'text-error' : 'text-on-surface-variant'}
          etiqueta="Pendiente"
          valor={soles(resumen.pendiente)}
          nota={
            resumen.cuotasPendientes > 0
              ? `${resumen.cuotasPendientes} cuota${resumen.cuotasPendientes > 1 ? 's' : ''} vencida${resumen.cuotasPendientes > 1 ? 's' : ''}`
              : 'Sin cuotas vencidas'
          }
        />
        <Tarjeta
          icono={CalendarClock}
          tono="text-on-surface-variant"
          etiqueta="Próximo"
          valor={resumen.proximo ? soles(resumen.proximo.monto) : '—'}
          nota={
            resumen.proximo
              ? `${resumen.proximo.concepto} · vence ${resumen.proximo.vence}`
              : 'No queda nada por vencer este año'
          }
        />
      </div>

      {/* Cuánto pagó cada año */}
      <section>
        <h3 className="mb-2.5 text-[11px] font-semibold text-on-surface-variant">Pagado por año</h3>

        <ul className="space-y-2">
          {anios.map(fila => (
            <li key={fila.anio} className="flex items-center gap-3">
              <span className="w-10 shrink-0 text-[11px] font-medium tabular-nums text-on-surface">
                {fila.anio}
              </span>

              <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-container">
                <span
                  className="block h-full rounded-full bg-chart-1"
                  style={{ width: `${(fila.pagado / mejorAnio) * 100}%` }}
                />
              </span>

              <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-on-surface-variant">
                {fila.cuotas} cuotas
              </span>
              <span className="w-[88px] shrink-0 text-right text-[11px] font-semibold tabular-nums text-on-surface">
                {soles(fila.pagado)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Lo último que entró */}
      <section>
        <h3 className="mb-2.5 text-[11px] font-semibold text-on-surface-variant">
          Últimos pagos registrados
        </h3>

        <ul className="overflow-hidden rounded-[12px] border border-outline-variant">
          {ultimos.map(pago => (
            <Movimiento key={pago.id} pago={pago} />
          ))}
        </ul>
      </section>

      {/* El año, mes a mes: un bloque por mes con lo que se pagó en él */}
      <section>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[11px] font-semibold text-on-surface-variant">Pagos mes a mes</h3>

          <div className="w-[104px]">
            <SelectMenu
              compacto
              etiqueta="Año"
              valor={anio === null ? '' : String(anio)}
              onCambio={valor => setAnioElegido(Number(valor))}
              opciones={disponibles.map(a => ({
                valor: String(a),
                etiqueta: String(a),
              }))}
            />
          </div>
        </div>

        <div className="space-y-3">
          {meses.map(mes => (
            <div key={mes.mes}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 px-0.5">
                <h4 className="text-xs font-semibold text-on-surface">
                  {mes.etiqueta} {anio}
                </h4>

                <span className="flex items-center gap-2 text-[11px] font-medium text-on-surface-variant">
                  <span
                    className={`inline-flex h-[20px] items-center rounded-full px-2 text-[10px] font-medium ${
                      tonoCuota[mes.estado]
                    }`}
                  >
                    {mes.estado}
                  </span>
                  <span className="font-semibold tabular-nums text-on-surface">
                    {soles(mes.monto)}
                  </span>
                </span>
              </div>

              <ul className="overflow-hidden rounded-[12px] border border-outline-variant">
                {mes.cuotas.map(pago => (
                  <Movimiento key={pago.id} pago={pago} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/**
 * Fila de un movimiento: el concepto arriba y, debajo, cómo se pagó —o cuándo
 * vence, si todavía no entró—.
 */
function Movimiento({ pago }: { pago: Pago }) {
  return (
    <li className="flex items-center gap-3 border-b border-outline-variant/60 px-3.5 py-2.5 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-on-surface">{pago.concepto}</span>
        <span className="block truncate text-[11px] font-medium text-on-surface-variant">
          {pago.pagadoEl
            ? `${pago.pagadoEl} · ${pago.medio} · ${pago.comprobante}`
            : `Vence ${pago.vence} · ${pago.estado}`}
        </span>
      </span>

      <span className="shrink-0 text-xs font-semibold tabular-nums text-on-surface">
        {soles(pago.monto)}
      </span>
    </li>
  )
}

/** Tarjeta del estado de cuenta: rótulo, cifra y la línea que la explica. */
function Tarjeta({
  icono: Icono,
  tono,
  etiqueta,
  valor,
  nota,
}: {
  icono: LucideIcon
  tono: string
  etiqueta: string
  valor: string
  nota: string
}) {
  return (
    <article className="rounded-[12px] border border-outline-variant p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
        <Icono size={14} strokeWidth={2} className={`shrink-0 ${tono}`} />
        {etiqueta}
      </p>
      <p className="mt-1.5 text-lg font-bold leading-6 tabular-nums text-on-surface">{valor}</p>
      <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">{nota}</p>
    </article>
  )
}

/* ────────────────────────────────────────────────────────────
   Historial
   ──────────────────────────────────────────────────────────── */

function Historial({
  pagos,
  filas,
  estadoInicial,
}: {
  pagos: Pago[]
  filas: number
  estadoInicial: 'todos' | EstadoCuota
}) {
  const [filtro, setFiltro] = useState<'todos' | EstadoCuota>(estadoInicial)
  const [busqueda, setBusqueda] = useState('')
  const [tanda, setTanda] = useState(1)

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return pagos.filter(pago => {
      if (filtro !== 'todos' && pago.estado !== filtro) return false
      if (!texto) return true
      return `${pago.concepto} ${pago.periodo} ${pago.medio ?? ''} ${pago.comprobante ?? ''}`
        .toLowerCase()
        .includes(texto)
    })
  }, [pagos, filtro, busqueda])

  // Cada tanda llena justo el hueco de la tabla; el resto se pide a mano.
  const visibles = filtrados.slice(0, tanda * filas)
  const hayMas = visibles.length < filtrados.length
  const huecos = Math.max(filas - visibles.length, 0)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Barra: buscador a la izquierda y filtro por estado a la derecha */}
      <div
        style={{ height: ALTO_BARRA }}
        className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-[18px]"
      >
        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            value={busqueda}
            onChange={e => {
              setBusqueda(e.target.value)
              setTanda(1)
            }}
            placeholder="Buscar por concepto, periodo o comprobante"
            aria-label="Buscar pagos"
            className="h-[34px] w-[280px] max-w-full rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
          />
        </div>

        <PillOpciones
          etiqueta="Estado de la cuota"
          opciones={FILTROS_PAGO}
          valor={filtro}
          onCambio={valor => {
            setFiltro(valor)
            setTanda(1)
          }}
          className="w-full min-w-[240px] max-w-[340px]"
        />
      </div>

      {/* La cabecera de la tabla queda fija y el cuerpo se desplaza */}
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <table className="w-full min-w-[900px] table-fixed border-separate border-spacing-0">
          <colgroup>
            <col style={{ width: '22%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>

          <thead>
            <tr style={{ height: ALTO_ENCABEZADOS }}>
              <th scope="col" className={th}>
                Concepto
              </th>
              <th scope="col" className={th}>
                Periodo
              </th>
              <th scope="col" className={th}>
                Vence
              </th>
              <th scope="col" className={th}>
                Pagado el
              </th>
              <th scope="col" className={th}>
                Medio
              </th>
              <th scope="col" className={th}>
                Comprobante
              </th>
              <th scope="col" className={th}>
                Monto
              </th>
              <th scope="col" className={th}>
                Estado
              </th>
            </tr>
          </thead>

          <tbody>
            {visibles.map(pago => (
              <tr
                key={pago.id}
                style={{ height: ALTO_FILA }}
                className="transition-colors hover:bg-surface-container-low"
              >
                <td className={`${td} font-medium text-on-surface`}>
                  <span className="block truncate">{pago.concepto}</span>
                </td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                  {pago.periodo}
                </td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>{pago.vence}</td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                  {pago.pagadoEl ?? '—'}
                </td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                  {pago.medio ?? '—'}
                </td>
                <td
                  className={`${td} whitespace-nowrap font-medium ${
                    pago.comprobante ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {pago.comprobante ?? '—'}
                </td>
                <td
                  className={`${td} whitespace-nowrap font-semibold tabular-nums text-on-surface`}
                >
                  {soles(pago.monto)}
                </td>
                <td className={td}>
                  <span
                    className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium ${
                      tonoCuota[pago.estado]
                    }`}
                  >
                    {pago.estado}
                  </span>
                </td>
              </tr>
            ))}

            {/* Filas vacías: sostienen la cuadrícula cuando sobran renglones */}
            <Huecos cantidad={huecos} columnas={8} />
          </tbody>
        </table>
      </div>

      {/* Pie: cuánto se está viendo y el salto a la siguiente tanda */}
      <div
        style={{ height: ALTO_PIE }}
        className="flex shrink-0 items-center justify-between gap-3 border-t border-outline-variant px-[18px]"
      >
        <p className="text-[11px] font-medium tabular-nums text-on-surface-variant">
          {filtrados.length === 0
            ? 'Ninguna cuota coincide con la búsqueda'
            : `Mostrando ${visibles.length} de ${filtrados.length} cuotas`}
        </p>

        {hayMas && (
          <button type="button" onClick={() => setTanda(t => t + 1)} className={BOTON_SECUNDARIO}>
            Cargar más
          </button>
        )}
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Comprobantes
   ──────────────────────────────────────────────────────────── */

function Comprobantes({ pagos, filas }: { pagos: Pago[]; filas: number }) {
  const [busqueda, setBusqueda] = useState('')
  const [anio, setAnio] = useState('todos')
  const [mes, setMes] = useState('todos')
  const [descargando, setDescargando] = useState<string | null>(null)
  const [falloDescarga, setFalloDescarga] = useState<string | null>(null)

  const emitidos = pagos.filter(pago => pago.comprobante)

  /** Años con comprobantes, del más reciente al más antiguo. */
  const anios = [...new Set(emitidos.map(p => p.anio))].sort((a, b) => b - a)

  // Sin `useMemo`: el compilador de React memoiza esto por su cuenta y la
  // lista de comprobantes se rearma en cada render de la pestaña.
  const texto = busqueda.trim().toLowerCase()
  const filtrados = emitidos.filter(pago => {
    if (anio !== 'todos' && pago.anio !== Number(anio)) return false
    if (mes !== 'todos' && pago.mes !== Number(mes)) return false
    if (!texto) return true
    return (pago.comprobante ?? '').toLowerCase().includes(texto)
  })

  const visibles = filtrados.slice(0, filas)
  const huecos = Math.max(filas - visibles.length, 0)

  async function descargar(pago: Pago) {
    if (!pago.comprobanteId || descargando) return
    setDescargando(pago.comprobanteId)
    setFalloDescarga(null)
    try {
      const archivo = await api.descargarComprobante(pago.comprobanteId)
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `${pago.comprobante ?? 'comprobante'}.pdf`
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (problema) {
      setFalloDescarga(mensajeAmable(problema))
    } finally {
      setDescargando(null)
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Barra: buscador por número y los filtros de periodo */}
      <div
        style={{ height: ALTO_BARRA }}
        className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-[18px]"
      >
        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por número de comprobante"
            aria-label="Buscar comprobante"
            className="h-[34px] w-[260px] max-w-full rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="w-[128px]">
            <SelectMenu
              compacto
              icono={CalendarDays}
              etiqueta="Mes"
              valor={mes}
              onCambio={setMes}
              opciones={[
                { valor: 'todos', etiqueta: 'Todo el año' },
                ...MES3.map((m, i) => ({
                  valor: String(i),
                  etiqueta: `${m[0].toUpperCase()}${m.slice(1)}`,
                })),
              ]}
            />
          </div>

          <div className="w-[104px]">
            <SelectMenu
              compacto
              etiqueta="Año"
              valor={anio}
              onCambio={setAnio}
              opciones={[
                { valor: 'todos', etiqueta: 'Todos' },
                ...anios.map(a => ({
                  valor: String(a),
                  etiqueta: String(a),
                })),
              ]}
            />
          </div>
        </div>
      </div>

      {falloDescarga && (
        <p role="alert" className="mx-[18px] mt-3 rounded-[7px] bg-error-container px-3 py-2 text-xs text-error">
          {falloDescarga}
        </p>
      )}

      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-0">
          <colgroup>
            <col style={{ width: '18%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '30%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>

          <thead>
            <tr style={{ height: ALTO_ENCABEZADOS }}>
              <th scope="col" className={th}>
                Comprobante
              </th>
              <th scope="col" className={th}>
                Fecha
              </th>
              <th scope="col" className={th}>
                Concepto
              </th>
              <th scope="col" className={th}>
                Medio
              </th>
              <th scope="col" className={th}>
                Monto
              </th>
              <th scope="col" className={`${th} text-right`}>
                Descargar
              </th>
            </tr>
          </thead>

          <tbody>
            {visibles.map(pago => (
              <tr
                key={pago.id}
                style={{ height: ALTO_FILA }}
                className="transition-colors hover:bg-surface-container-low"
              >
                <td className={`${td} whitespace-nowrap font-medium text-primary`}>
                  {pago.comprobante}
                </td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>
                  {pago.pagadoEl}
                </td>
                <td className={`${td} font-medium text-on-surface`}>
                  <span className="block truncate">{pago.concepto}</span>
                </td>
                <td className={`${td} whitespace-nowrap text-on-surface-variant`}>{pago.medio}</td>
                <td
                  className={`${td} whitespace-nowrap font-semibold tabular-nums text-on-surface`}
                >
                  {soles(pago.monto)}
                </td>
                <td className={`${td} text-right`}>
                  <button
                    type="button"
                    aria-label={`Descargar ${pago.comprobante}`}
                    title="Descargar comprobante"
                    disabled={!pago.comprobanteId || descargando === pago.comprobanteId}
                    onClick={() => void descargar(pago)}
                    className="inline-flex h-7 w-7 items-center justify-center text-primary transition-colors hover:text-primary-hover disabled:cursor-not-allowed disabled:text-on-surface-variant"
                  >
                    <Download size={15} strokeWidth={2} />
                  </button>
                </td>
              </tr>
            ))}

            <Huecos cantidad={huecos} columnas={6} />
          </tbody>
        </table>
      </div>

      {/* Pie: cuánto se está viendo de lo emitido */}
      <div
        style={{ height: ALTO_PIE }}
        className="flex shrink-0 items-center justify-between gap-3 border-t border-outline-variant px-[18px]"
      >
        <p className="text-[11px] font-medium tabular-nums text-on-surface-variant">
          {filtrados.length === 0
            ? 'Ningún comprobante coincide con la búsqueda'
            : `Mostrando ${visibles.length} de ${filtrados.length} comprobantes`}
        </p>

        {filtrados.length > visibles.length && (
          <p className="text-[11px] font-medium text-on-surface-variant">
            Acotá el periodo para ver el resto
          </p>
        )}
      </div>
    </div>
  )
}

/** Renglones en blanco que completan la cuadrícula de una tabla corta. */
function Huecos({ cantidad, columnas }: { cantidad: number; columnas: number }) {
  return (
    <>
      {Array.from({ length: cantidad }, (_, i) => (
        <tr key={`hueco-${i}`} aria-hidden style={{ height: ALTO_FILA }}>
          {Array.from({ length: columnas }, (_, c) => (
            <td key={c} className="border-b border-outline-variant/60 px-3" />
          ))}
        </tr>
      ))}
    </>
  )
}
