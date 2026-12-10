import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Banknote,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Hourglass,
  Landmark,
  LoaderCircle,
  ScrollText,
  Search,
  Clock,
  TriangleAlert,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import PillOpciones from '../../components/ui/PillOpciones'
import { api, EstadoCarga, useAhora, useRefrescoVisible, TITULO_PAGINA } from '@kooaly/api'
import { CifraEsqueleto } from '../../components/esqueletos/Pantallas'
import { useChild } from '../../context/child-context'
import { useAnioActivo, useFormasDePago, usePagosDe } from '../../datos'
import PagarCuota from '../../components/pagos/PagarCuota'

type FilterType = 'all' | 'pending' | 'paid'

const filterList = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'paid', label: 'Pagados' },
] as const

/** Estado de una cuota: define el glifo y el tono de la etiqueta. */
type EstadoCuota = 'Vencido' | 'Próximo' | 'Pendiente'

const TONO_ESTADO: Record<
  EstadoCuota,
  { icono: typeof TriangleAlert; texto: string; pastilla: string }
> = {
  Vencido: {
    icono: TriangleAlert,
    texto: 'text-error',
    pastilla: 'bg-error-container text-on-error-container',
  },
  Próximo: {
    icono: Clock,
    texto: 'text-warning',
    pastilla: 'bg-warning-container text-on-warning-container',
  },
  Pendiente: {
    icono: Hourglass,
    texto: 'text-on-surface-variant',
    pastilla: 'bg-surface-container text-on-surface-variant',
  },
}

const METODO_ICONO: Record<string, typeof CreditCard> = {
  credit_card: CreditCard,
  account_balance: Landmark,
  payments: Banknote,
}

/** Nombre del mes de una fecha ISO, para rotular la cuota. */
const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** Soles con dos decimales, como los rotula el colegio. */
const soles = (monto: number) =>
  `S/ ${monto.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

/** El icono depende del medio con que se pagó. */
const ICONO_POR_MEDIO: Record<string, string> = {
  tarjeta: 'credit_card',
  transferencia: 'account_balance',
  efectivo: 'payments',
  yape: 'payments',
}

const HISTORY_PAGE_SIZE_DEF = 5

const HISTORY_PAGE_SIZE = HISTORY_PAGE_SIZE_DEF

/** Cabecera de tabla: mismo rótulo corto y gris en las dos de la página. */
const TH =
  'border-b border-outline-variant bg-surface-container-low px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant'

export default function PagosPage() {
  const ahora = useAhora()
  const anioLectivo = useAnioActivo()
  /* Un solo año por ahora: el backend no guarda los cerrados como catálogo
     navegable, y ofrecer 2024 y 2023 en el desplegable llevaría a pantallas
     vacías. */
  const years = [`Año académico ${anioLectivo}`]
  const { hijoActivo } = useChild()
  const estudianteActivo = hijoActivo?.nombre ?? 'Estudiante'
  const {
    deudaTotal,
    cargos,
    pagos,
    cargando,
    refrescando,
    error,
    recargar,
  } = usePagosDe(
    hijoActivo?.matriculaId ?? null
  )

  /* Que tesorería registre un pago relee el estado de cuenta. El gris se
     queda en las tres cifras —los títulos de las tarjetas y el filtro de año
     no se mueven—, y con una respuesta rápida no llega a verse. */
  const releyendo = useRefrescoVisible(refrescando)
  /* El estado de cuenta es sensible al estudiante activo: al cambiarlo se
     bloquea la vista con su esqueleto hasta recibir sus propios cargos y pagos. */
  const enGris = cargando || releyendo

  /* Lo que falta pagar, en la forma que ya pinta la tabla. Un cargo vencido
     lleva la acción principal; uno que aún no vence se puede adelantar. */
  const pendingPayments = useMemo(
    () =>
      cargos
        .filter(c => c.saldo > 0)
        .map(c => {
          const vencido = c.estado === 'vencido'
          const mes = c.periodoMes ? MESES[new Date(c.periodoMes).getMonth()] : c.concepto

          return {
            /* El identificador del cargo viaja hasta la fila: dos pensiones
               del mismo concepto en meses distintos comparten nombre, y
               usarlo de clave hacía que React tratara dos filas como una. */
            id: c.id,
            estudiante: estudianteActivo,
            month: mes,
            quota: c.concepto,
            amount: soles(c.saldo),
            due: fechaCorta(c.venceEn),
            status: (vencido
              ? 'Vencido'
              : c.estado === 'parcial'
                ? 'Próximo'
                : 'Pendiente') as EstadoCuota,
            action: vencido ? 'Pagar ahora' : 'Pagar',
            primaria: vencido,
          }
        }),
    [cargos, estudianteActivo]
  )

  const pagadoEnElAnio = useMemo(() => pagos.reduce((total, p) => total + p.monto, 0), [pagos])

  /* El cargo impago que vence antes. Null si no queda ninguno, en cuyo caso la
     tarjeta lo dice en vez de enseñar una fecha inventada. */
  const proximo = useMemo(() => {
    const impagos = cargos
      .filter(c => c.saldo > 0)
      .sort((a, b) => a.venceEn.localeCompare(b.venceEn))
    const siguiente = impagos[0]
    if (!siguiente) return null

    const dias = Math.ceil((new Date(siguiente.venceEn).getTime() - ahora.getTime()) / 86_400_000)
    return {
      concepto: siguiente.concepto,
      mes: siguiente.periodoMes ? MESES[new Date(siguiente.periodoMes).getMonth()] : '',
      fecha: fechaCorta(siguiente.venceEn),
      dias,
    }
  }, [ahora, cargos])

  const historyPayments = useMemo(
    () =>
      pagos.map(p => ({
        /* Igual que arriba: la referencia del banco puede repetirse —o venir
           vacía—, así que la clave es el identificador del pago. */
        id: p.id,
        estudiante: estudianteActivo,
        date: fechaCorta(p.pagadoEn),
        year: String(new Date(p.pagadoEn).getFullYear()),
        description: p.concepto,
        amountValue: p.monto,
        amount: soles(p.monto),
        method: p.medio,
        methodIcon: ICONO_POR_MEDIO[p.medioCodigo] ?? 'payments',
        op: p.referencia ?? p.id.slice(0, 8).toUpperCase(),
        comprobanteId: p.comprobanteId,
        comprobante: p.comprobante,
      })),
    [pagos, estudianteActivo]
  )

  const { formas } = useFormasDePago()
  /** La cuota que se está pagando, con la ventana abierta. */
  const [pagando, setPagando] = useState<{ id: string; titulo: string; monto: string } | null>(null)

  const [filter, setFilter] = useState<FilterType>('all')
  const [yearOpen, setYearOpen] = useState(false)
  const [year, setYear] = useState(years[0])
  const yearRef = useRef<HTMLDivElement>(null)

  // Paginación del historial de pagos
  const [historyPage, setHistoryPage] = useState(1)
  const [historySearch, setHistorySearch] = useState('')
  const [descargandoId, setDescargandoId] = useState<string | null>(null)
  const [errorRecibo, setErrorRecibo] = useState<string | null>(null)
  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLocaleLowerCase('es-PE')
    if (!query) return historyPayments

    return historyPayments.filter(payment =>
      [payment.estudiante, payment.year, payment.description, payment.amount, String(payment.amountValue)]
        .join(' ')
        .toLocaleLowerCase('es-PE')
        .includes(query)
    )
  }, [historyPayments, historySearch])
  const historyTotalPages = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PAGE_SIZE))
  const historyStart = (historyPage - 1) * HISTORY_PAGE_SIZE
  const pagedHistory = filteredHistory.slice(historyStart, historyStart + HISTORY_PAGE_SIZE)

  /* El filtro decide qué tablas se muestran: «pagados» esconde lo pendiente
     y viceversa, que es lo que el rótulo promete. */
  const mostrarPendientes = filter !== 'paid'
  const mostrarHistorial = filter !== 'pending'

  const pendientes = pendingPayments

  useEffect(() => {
    if (!yearOpen) return
    const onDown = (e: MouseEvent) => {
      if (yearRef.current && !yearRef.current.contains(e.target as Node)) setYearOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setYearOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [yearOpen])

  /* Una búsqueda puede dejar la página actual fuera del resultado. Volver a
     la primera evita una tabla aparentemente vacía cuando sí hay coincidencias. */
  useEffect(() => {
    setHistoryPage(1)
  }, [historySearch])

  const descargarBoleta = async (pago: (typeof historyPayments)[number]) => {
    if (!pago.comprobanteId || descargandoId) return

    setDescargandoId(pago.id)
    setErrorRecibo(null)
    try {
      const contenido = await api.descargarComprobante(pago.comprobanteId)
      const url = URL.createObjectURL(contenido)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `${pago.comprobante ?? 'boleta'}.pdf`
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch {
      setErrorRecibo('No se pudo descargar la boleta. Volvé a intentarlo.')
    } finally {
      setDescargandoId(null)
    }
  }

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {/* Solo el fallo: la espera la cuentan las cifras en gris. */}
          {error && (
            <div className="px-6 pt-6 sm:px-7">
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="el estado de cuenta"
              />
            </div>
          )}
          <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-6 pb-10 pt-8 sm:px-7">
            {/* ── Encabezado ───────────────────────────────────────── */}
            <div className="flex max-w-[768px] flex-col gap-2">
              <h1 className={TITULO_PAGINA}>Pensiones</h1>
              <p className="text-base font-medium leading-6 text-on-surface-variant">
                Lo que queda por pagar y el historial completo del ciclo académico.
              </p>
            </div>

            {/* ── Resumen ──────────────────────────────────────────── */}
            <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="flex flex-col justify-between rounded-xl bg-surface p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <TriangleAlert
                      size={18}
                      strokeWidth={2}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <h2 className="text-[15px] font-bold leading-5 text-on-surface">Deuda total</h2>
                  </div>
                  <p className="mt-1 text-[13px] font-medium text-on-surface-variant">
                    Monto pendiente de regularizar
                  </p>
                </div>
                <p className="mt-6 text-4xl font-bold leading-none tracking-tight text-error">
                  {enGris ? <CifraEsqueleto /> : soles(deudaTotal)}
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-xl bg-surface p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Banknote
                      size={18}
                      strokeWidth={2}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <h2 className="text-[15px] font-bold leading-5 text-on-surface">
                      Pagado en el año
                    </h2>
                  </div>
                  <p className="mt-1 text-[13px] font-medium text-on-surface-variant">
                    Ciclo académico {anioLectivo}
                  </p>
                </div>
                <p className="mt-6 text-4xl font-bold leading-none tracking-tight text-on-surface">
                  {enGris ? <CifraEsqueleto /> : soles(pagadoEnElAnio)}
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-xl bg-surface p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <CalendarDays
                      size={18}
                      strokeWidth={2}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <h2 className="text-[15px] font-bold leading-5 text-on-surface">
                      Próximo vencimiento
                    </h2>
                  </div>
                  <p className="mt-1 text-[13px] font-medium text-on-surface-variant">
                    {proximo
                      ? `${proximo.concepto}${proximo.mes ? ` — ${proximo.mes}` : ''}`
                      : 'Nada pendiente'}
                  </p>
                </div>
                <div className="mt-6">
                  <p className="text-2xl font-bold leading-none tracking-tight text-on-surface">
                    {enGris ? (
                      <CifraEsqueleto className="h-7 w-32" />
                    ) : proximo ? (
                      proximo.fecha
                    ) : (
                      '—'
                    )}
                  </p>
                  {proximo && (
                    /* Rojo si ya venció y ámbar si está por vencer: el color
                       tiene que decir lo mismo que el texto. */
                    <span
                      className={`mt-2.5 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        proximo.dias < 0
                          ? 'bg-error-container text-error'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {proximo.dias < 0
                        ? `Venció hace ${Math.abs(proximo.dias)} día${Math.abs(proximo.dias) === 1 ? '' : 's'}`
                        : proximo.dias === 0
                          ? 'Vence hoy'
                          : `Vence en ${proximo.dias} día${proximo.dias === 1 ? '' : 's'}`}
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* ── Filtros ──────────────────────────────────────────── */}
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div ref={yearRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setYearOpen(p => !p)}
                  aria-haspopup="listbox"
                  aria-expanded={yearOpen}
                  className="flex h-9 items-center gap-2 rounded-[7px] border border-outline-variant bg-surface px-3 text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {year}
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${yearOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {yearOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 top-full z-50 mt-2 min-w-[220px] overflow-hidden rounded-[14px] border border-outline-variant bg-surface p-1.5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)]"
                  >
                    {years.map(y => (
                      <button
                        key={y}
                        type="button"
                        role="option"
                        aria-selected={year === y}
                        onClick={() => {
                          setYear(y)
                          setYearOpen(false)
                        }}
                        className={`flex w-full items-center rounded-[10px] px-2.5 py-2 text-left text-sm outline-none transition-colors hover:bg-surface-container ${
                          year === y ? 'font-semibold text-primary' : 'font-medium text-on-surface'
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <PillOpciones
                opciones={filterList}
                valor={filter}
                onCambio={setFilter}
                etiqueta="Filtrar pagos"
                className="w-full sm:w-[300px]"
              />
            </div>

            {/* ── Pagos pendientes ─────────────────────────────────── */}
            {mostrarPendientes && (
              <section className="flex flex-col gap-3">
                <h2 className="text-base font-bold leading-6 text-on-surface">Pagos pendientes</h2>

                <div className="overflow-hidden rounded-xl bg-surface">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[840px] border-collapse text-left">
                      <thead>
                        <tr>
                          <th scope="col" className={TH}>
                            Mes / cuota
                          </th>
                          <th scope="col" className={TH}>
                            Estudiante
                          </th>
                          <th scope="col" className={TH}>
                            Monto
                          </th>
                          <th scope="col" className={TH}>
                            Vencimiento
                          </th>
                          <th scope="col" className={TH}>
                            Estado
                          </th>
                          <th scope="col" className={`${TH} text-right`}>
                            Acción
                          </th>
                        </tr>
                      </thead>
                      <tbody className="text-sm">
                        {pendientes.map((p, i) => {
                          const tono = TONO_ESTADO[p.status]
                          const Icono = tono.icono
                          return (
                            <tr
                              key={p.id}
                              className={`transition-colors hover:bg-surface-container-low ${
                                i > 0 ? 'border-t border-outline-variant' : ''
                              }`}
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <Icono
                                    size={18}
                                    strokeWidth={2}
                                    className={`shrink-0 ${tono.texto}`}
                                  />
                                  <div>
                                    <p className="font-semibold text-on-surface">{p.month}</p>
                                    <p className="text-xs text-on-surface-variant">{p.quota}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 font-medium text-on-surface">
                                {p.estudiante}
                              </td>
                              <td className="px-5 py-4 font-semibold text-on-surface">
                                {p.amount}
                              </td>
                              <td className="px-5 py-4 text-on-surface-variant">{p.due}</td>
                              <td className="px-5 py-4">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${tono.pastilla}`}
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPagando({
                                      id: p.id,
                                      titulo: p.month === p.quota ? p.quota : `${p.quota} de ${p.month}`,
                                      monto: p.amount,
                                    })
                                  }
                                  className={
                                    p.primaria
                                      ? 'inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-action px-3 text-[13px] font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary'
                                      : 'inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-outline-variant px-3 text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary'
                                  }
                                >
                                  {p.action}
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* ── Historial ────────────────────────────────────────── */}
            {mostrarHistorial && (
              <section className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-base font-bold leading-6 text-on-surface">
                    Historial de pagos
                  </h2>
                  <label className="flex h-9 w-full items-center gap-2 rounded-full border border-outline-variant bg-surface px-3.5 shadow-xs transition-colors focus-within:border-primary sm:max-w-[340px]">
                    <Search size={14} strokeWidth={1.5} className="shrink-0 text-on-surface-variant" />
                    <input
                      value={historySearch}
                      onChange={event => setHistorySearch(event.target.value)}
                      placeholder="Buscar por año, descripción o monto…"
                      aria-label="Buscar en el historial de pagos"
                      className="min-w-0 flex-1 bg-transparent text-[13px] font-normal text-on-surface outline-none placeholder:text-on-surface-variant"
                    />
                  </label>
                </div>

                {errorRecibo && (
                  <p role="alert" className="text-sm font-medium text-error">
                    {errorRecibo}
                  </p>
                )}

                <div className="overflow-hidden rounded-xl bg-surface">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[960px] border-collapse text-left">
                      <thead>
                        <tr>
                          <th scope="col" className={TH}>
                            Fecha
                          </th>
                          <th scope="col" className={TH}>
                            Descripción
                          </th>
                          <th scope="col" className={TH}>
                            Estudiante
                          </th>
                          <th scope="col" className={TH}>
                            Monto
                          </th>
                          <th scope="col" className={TH}>
                            Método
                          </th>
                          <th scope="col" className={TH}>
                            N.º operación
                          </th>
                          <th scope="col" className={`${TH} text-right`}>
                            Recibo
                          </th>
                        </tr>
                      </thead>
                      <tbody className="text-sm">
                        {pagedHistory.map((p, i) => {
                          const Metodo = METODO_ICONO[p.methodIcon] ?? CreditCard
                          return (
                            <tr
                              key={p.id}
                              className={`transition-colors hover:bg-surface-container-low ${
                                i > 0 ? 'border-t border-outline-variant' : ''
                              }`}
                            >
                              <td className="px-5 py-4 text-on-surface-variant">{p.date}</td>
                              <td className="px-5 py-4 font-semibold text-on-surface">
                                {p.description}
                              </td>
                              <td className="px-5 py-4 font-medium text-on-surface">
                                {p.estudiante}
                              </td>
                              <td className="px-5 py-4 font-semibold text-on-surface">
                                {p.amount}
                              </td>
                              <td className="px-5 py-4 text-on-surface-variant">
                                <span className="flex items-center gap-1.5">
                                  <Metodo size={15} strokeWidth={2} className="shrink-0" />
                                  {p.method}
                                </span>
                              </td>
                              <td className="px-5 py-4 font-mono text-xs text-on-surface-variant">
                                {p.op}
                              </td>
                              <td className="px-5 py-4 text-right">
                                {p.comprobanteId ? (
                                  <button
                                    type="button"
                                    title={`Descargar ${p.comprobante ?? 'boleta'}`}
                                    aria-label={`Descargar boleta de ${p.description}`}
                                    aria-busy={descargandoId === p.id}
                                    disabled={Boolean(descargandoId)}
                                    onClick={() => void descargarBoleta(p)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-primary focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-50"
                                  >
                                    {descargandoId === p.id ? (
                                      <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
                                    ) : (
                                      <ScrollText size={16} strokeWidth={2} />
                                    )}
                                  </button>
                                ) : (
                                  <span className="text-xs text-on-surface-variant">Sin boleta</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                        {pagedHistory.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-5 py-12 text-center text-sm font-medium text-on-surface-variant">
                              No encontramos pagos que coincidan con «{historySearch}».
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Paginación */}
                  <div className="flex flex-col items-center justify-between gap-3 border-t border-outline-variant px-5 py-3 sm:flex-row">
                    <p className="text-xs font-medium text-on-surface-variant">
                      Mostrando{' '}
                      <span className="font-semibold text-on-surface">{filteredHistory.length ? historyStart + 1 : 0}</span>–
                      <span className="font-semibold text-on-surface">
                        {historyStart + pagedHistory.length}
                      </span>{' '}
                      de{' '}
                      <span className="font-semibold text-on-surface">
                        {filteredHistory.length}
                      </span>{' '}
                      pagos
                    </p>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                        disabled={historyPage === 1}
                        title="Anterior"
                        aria-label="Página anterior"
                        className="flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      >
                        <ChevronLeft size={16} strokeWidth={2} />
                      </button>

                      {Array.from({ length: historyTotalPages }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setHistoryPage(page)}
                          aria-current={historyPage === page ? 'page' : undefined}
                          className={`h-8 min-w-8 rounded-[7px] px-2 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                            historyPage === page
                              ? 'bg-action text-on-action'
                              : 'text-on-surface-variant hover:bg-surface-container'
                          }`}
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
                        disabled={historyPage === historyTotalPages}
                        title="Siguiente"
                        aria-label="Página siguiente"
                        className="flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      >
                        <ChevronRight size={16} strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {pagando && hijoActivo?.matriculaId && (
        <PagarCuota
          matriculaId={hijoActivo.matriculaId}
          cargo={pagando}
          formas={formas}
          onPagado={recargar}
          onCerrar={() => setPagando(null)}
        />
      )}

      <MobileNav />
    </div>
  )
}
