import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Banknote,
  ChevronDown,
  Clock3,
  CreditCard,
  Landmark,
  LoaderCircle,
  ScrollText,
  Search,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { api, Esqueleto, EstadoCarga, useAhora, useRefrescoVisible } from '@kooaly/api'
import { CifraEsqueleto } from '../../components/esqueletos/Pantallas'
import { useChild } from '../../context/child-context'
import { useAnioActivo, useFormasDePago, usePagosDe } from '../../datos'
import PagarCuota from '../../components/pagos/PagarCuota'
import './pagos.css'

/** Estado de una cuota: va escrito en la etiqueta de su tarjeta. */
type EstadoCuota = 'Vencido' | 'Próximo' | 'Pendiente'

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

/**
 * Los dos tramos en que el colegio parte el año para leer los pagos. Lo de
 * enero a julio —la matrícula incluida— cae en el primero; desde agosto, en
 * el segundo.
 */
const TRAMOS = ['Marzo – Agosto', 'Agosto – Diciembre'] as const
const tramoDe = (fecha: Date) => (fecha.getMonth() < 7 ? 0 : 1)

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
        pagadoEn: p.pagadoEn,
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

  const [yearOpen, setYearOpen] = useState(false)
  const [year, setYear] = useState(years[0])
  const yearRef = useRef<HTMLDivElement>(null)

  const [historySearch, setHistorySearch] = useState('')
  const [descargandoId, setDescargandoId] = useState<string | null>(null)
  const [errorRecibo, setErrorRecibo] = useState<string | null>(null)
  /* En orden de pago: del primero al último, como se fueron haciendo. */
  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLocaleLowerCase('es-PE')
    const coinciden = query
      ? historyPayments.filter(payment =>
          [payment.estudiante, payment.year, payment.description, payment.amount, String(payment.amountValue)]
            .join(' ')
            .toLocaleLowerCase('es-PE')
            .includes(query)
        )
      : historyPayments
    return [...coinciden].sort((a, b) => a.pagadoEn.localeCompare(b.pagadoEn))
  }, [historyPayments, historySearch])

  /* Repartidos por año y tramo: «2026 · Marzo – Agosto», «2026 · Agosto –
     Diciembre». La lista ya viene en orden, así que cada tramo nuevo empieza
     donde cambia la clave. */
  const historialPorTramo = useMemo(() => {
    const grupos: { clave: string; rotulo: string; pagos: typeof filteredHistory }[] = []
    for (const pago of filteredHistory) {
      const fecha = new Date(pago.pagadoEn)
      const tramo = tramoDe(fecha)
      const clave = `${fecha.getFullYear()}-${tramo}`
      let grupo = grupos[grupos.length - 1]
      if (!grupo || grupo.clave !== clave) {
        grupo = { clave, rotulo: `${fecha.getFullYear()} · ${TRAMOS[tramo]}`, pagos: [] }
        grupos.push(grupo)
      }
      grupo.pagos.push(pago)
    }
    return grupos
  }, [filteredHistory])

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
          <div className="pagos-pagina">
            {/* ── Encabezado, como el de «Tu Horario» ──────────────── */}
            <div className="pagos-encabezado">
              <h1>Pagos</h1>
              <p>Lo que queda por pagar y el historial completo del ciclo académico.</p>
            </div>

            {/* ── El año, con la línea gris debajo ─────────────────── */}
            <div className="pagos-barra">
              <div ref={yearRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setYearOpen(p => !p)}
                  aria-haspopup="listbox"
                  aria-expanded={yearOpen}
                  className="pagos-anio"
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
                        className={`flex w-full items-center rounded-[10px] px-2.5 py-2 text-left text-[13px] outline-none transition-colors hover:bg-surface-container ${
                          year === y ? 'font-semibold text-primary' : 'font-medium text-on-surface'
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pagos-cuerpo">
              {/* ── Resumen: una franja blanca con filete gris, en tres partes ── */}
              <section className="pagos-resumen" aria-label="Resumen del estado de cuenta">
                <div className="pagos-cifra">
                  <span className="pagos-cifra-rotulo">Deuda total</span>
                  <span className="pagos-cifra-valor text-error">
                    {enGris ? <CifraEsqueleto className="h-6 w-28" /> : soles(deudaTotal)}
                  </span>
                  <span className="pagos-cifra-detalle">Monto pendiente de regularizar</span>
                </div>

                <div className="pagos-cifra">
                  <span className="pagos-cifra-rotulo">Pagado en el año</span>
                  <span className="pagos-cifra-valor">
                    {enGris ? <CifraEsqueleto className="h-6 w-28" /> : soles(pagadoEnElAnio)}
                  </span>
                  <span className="pagos-cifra-detalle">Ciclo académico {anioLectivo}</span>
                </div>

                <div className="pagos-cifra">
                  <span className="pagos-cifra-rotulo">Próximo vencimiento</span>
                  <span className="pagos-cifra-valor">
                    {enGris ? (
                      <CifraEsqueleto className="h-6 w-28" />
                    ) : proximo ? (
                      proximo.fecha
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="pagos-cifra-detalle">
                    {proximo
                      ? `${proximo.concepto}${proximo.mes ? ` — ${proximo.mes}` : ''}`
                      : 'Nada pendiente'}
                    {proximo && !enGris && (
                      <span className={`pagos-etiqueta${proximo.dias < 0 ? ' pagos-etiqueta--alerta' : ''}`}>
                        {proximo.dias < 0
                          ? `Venció hace ${Math.abs(proximo.dias)} día${Math.abs(proximo.dias) === 1 ? '' : 's'}`
                          : proximo.dias === 0
                            ? 'Vence hoy'
                            : `Vence en ${proximo.dias} día${proximo.dias === 1 ? '' : 's'}`}
                      </span>
                    )}
                  </span>
                </div>
              </section>

              {/* ── Pagos pendientes: una tarjeta por cuota ──────────── */}
              <section aria-labelledby="pagos-pendientes">
                  <div className="pagos-seccion-titulo">
                    <h2 id="pagos-pendientes">Pagos pendientes</h2>
                    {!enGris && <small>{pendientes.length}</small>}
                  </div>

                  {enGris ? (
                    <div className="pagos-cuotas">
                      <Esqueleto className="pagos-esqueleto" />
                      <Esqueleto className="pagos-esqueleto" />
                      <Esqueleto className="pagos-esqueleto" />
                    </div>
                  ) : pendientes.length === 0 ? (
                    <p className="pagos-vacia">No hay pagos pendientes: todo está al día.</p>
                  ) : (
                    <div className="pagos-cuotas">
                      {pendientes.map(p => (
                        <article key={p.id} className="pagos-cuota">
                          <div className="pagos-cuota-cabecera">
                            <strong title={p.month}>{p.month}</strong>
                            <span className="pagos-cuota-monto">{p.amount}</span>
                          </div>
                          <span className="pagos-cuota-detalle">
                            {p.month === p.quota ? p.estudiante : `${p.quota} · ${p.estudiante}`}
                          </span>
                          <span className="pagos-cuota-hora">
                            <Clock3 size={13} aria-hidden />
                            Vence el {p.due}
                          </span>
                          <div className="pagos-cuota-pie">
                            <span className="pagos-etiqueta">{p.status}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setPagando({
                                  id: p.id,
                                  titulo: p.month === p.quota ? p.quota : `${p.quota} de ${p.month}`,
                                  monto: p.amount,
                                })
                              }
                              className={`pagos-pagar${p.primaria ? ' pagos-pagar--principal' : ''}`}
                            >
                              {p.action}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
              </section>

              {/* ── Historial: una fila ancha y baja por pago, en orden de pago ── */}
              <section aria-labelledby="pagos-historial">
                <div className="pagos-seccion-titulo">
                  <h2 id="pagos-historial">Historial de pagos</h2>
                  <label className="pagos-buscar">
                    <Search size={13} strokeWidth={2} aria-hidden />
                    <input
                      value={historySearch}
                      onChange={event => setHistorySearch(event.target.value)}
                      placeholder="Buscar por año, descripción o monto…"
                      aria-label="Buscar en el historial de pagos"
                    />
                  </label>
                </div>

                {errorRecibo && (
                  <p role="alert" className="mb-3 text-[13px] font-medium text-error">
                    {errorRecibo}
                  </p>
                )}

                {enGris ? (
                  <div className="pagos-movimientos">
                    <Esqueleto className="pagos-movimiento-esqueleto" />
                    <Esqueleto className="pagos-movimiento-esqueleto" />
                    <Esqueleto className="pagos-movimiento-esqueleto" />
                  </div>
                ) : historialPorTramo.length === 0 ? (
                  <p className="pagos-vacia">
                    {historySearch.trim()
                      ? `No encontramos pagos que coincidan con «${historySearch}».`
                      : 'Todavía no hay pagos registrados.'}
                  </p>
                ) : (
                  historialPorTramo.map(grupo => (
                    <div key={grupo.clave} className="pagos-tramo">
                      <p className="pagos-rotulo">{grupo.rotulo}</p>
                      <ul className="pagos-movimientos">
                        {grupo.pagos.map(p => {
                          const Metodo = METODO_ICONO[p.methodIcon] ?? CreditCard
                          return (
                            <li key={p.id} className="pagos-movimiento">
                              <span className="pagos-movimiento-fecha">{p.date}</span>
                              <strong className="pagos-movimiento-concepto" title={p.description}>
                                {p.description}
                              </strong>
                              <span className="pagos-movimiento-metodo">
                                <Metodo size={14} strokeWidth={2} aria-hidden />
                                {p.method}
                              </span>
                              <span className="pagos-movimiento-op" title="N.º de operación">
                                {p.op}
                              </span>
                              <span className="pagos-movimiento-monto">{p.amount}</span>
                              <span className="pagos-movimiento-recibo">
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
                                  <span className="text-[11px] text-on-surface-variant">Sin boleta</span>
                                )}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            </div>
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
