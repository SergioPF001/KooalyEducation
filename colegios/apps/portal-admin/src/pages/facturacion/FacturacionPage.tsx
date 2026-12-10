import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Download, FileText } from 'lucide-react'
import {
  Esqueleto,
  Girador,
  TARJETA,
  api,
  mensajeAmable,
  useConsulta,
  type ComprobantePlan,
  TITULO_PAGINA,
} from '@kooaly/api'
import AppShell from '../../components/layout/AppShell'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'
import { useInstitucion } from '../../institucion/contexto'
import {
  PLANES,
  enlaceAsesor,
  enlaceCambioDePlan,
  planSiguiente,
  precioCorto,
  type PlanKooaly,
} from '../plan/planes'

/* ────────────────────────────────────────────────────────────
   Facturación: lo que el colegio le paga a Kooaly.

   Arriba el plan contratado y hasta cuándo está pagado; en medio,
   el plan que sigue —o, en el más alto, lo que incluye el suyo—;
   abajo los comprobantes de cada pago, en PDF. Los pagos los
   registra Kooaly (`npm run facturacion` en el backend): desde
   acá solo se consultan y se descargan.
   ──────────────────────────────────────────────────────────── */

/* Leída y escrita en UTC: con la zona del navegador, la medianoche UTC de
   Lima cae en el día anterior y el periodo se corría un día hacia atrás. */
const FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** `AAAA-MM-DD` es un día, no un instante: se lee y se escribe en UTC para que no se corra uno. */
function dia(valor: string): string {
  return FECHA.format(new Date(`${valor}T00:00:00Z`)).replace('.', '')
}

function instante(valor: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Lima',
  })
    .format(new Date(valor))
    .replace('.', '')
}

function importe(monto: string, moneda: string): string {
  const numero = Number(monto).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${moneda === 'PEN' ? 'S/' : moneda} ${numero}`
}

export default function FacturacionPage() {
  const { datos: colegio } = useInstitucion()
  const consulta = useConsulta(senal => api.facturacion(senal), [], { temas: ['institucion'] })
  const actual = PLANES.find(plan => plan.clave === colegio?.plan) ?? null

  return (
    <AppShell title="Facturación">
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-8 pb-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <h1 className={TITULO_PAGINA}>Facturación</h1>
          <Link
            to="/plan"
            className="inline-flex items-center gap-1.5 rounded-[7px] text-sm font-medium text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
          >
            Todos los planes
            <ArrowRight size={16} strokeWidth={2} aria-hidden />
          </Link>
        </header>

        <section aria-labelledby="facturacion-plan">
          <h2 id="facturacion-plan" className="mb-3 text-sm font-semibold leading-5 text-on-surface">
            Plan
          </h2>
          <div className={`rounded-2xl p-5 ${TARJETA}`}>
            {actual ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-lg font-semibold leading-7 text-on-surface">{actual.nombre}</p>
                  <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-medium leading-5 text-on-surface-variant">
                    {precioCorto(actual)}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-5 text-on-surface-variant">
                  {actual.nota}
                  {consulta.datos?.vigenteHasta && (
                    <>
                      {' · '}
                      <span className="text-on-surface">
                        Pagado hasta el {dia(consulta.datos.vigenteHasta)}
                      </span>
                    </>
                  )}
                </p>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Esqueleto className="h-6 w-40" />
                <Esqueleto className="h-4 w-72 max-w-full" />
              </div>
            )}
          </div>
        </section>

        {actual && <TarjetaSiguiente actual={actual} colegio={colegio?.nombre} />}

        <section aria-labelledby="facturacion-comprobantes">
          <h2 id="facturacion-comprobantes" className="mb-3 text-sm font-semibold leading-5 text-on-surface">
            Comprobantes recientes
          </h2>
          <div className={`rounded-2xl ${TARJETA}`}>
            {consulta.cargando && !consulta.datos ? (
              <ul aria-hidden className="divide-y divide-outline-variant">
                {[0, 1, 2].map(i => (
                  <li key={i} className="flex items-center gap-4 px-5 py-4">
                    <div className="flex flex-1 flex-col gap-2">
                      <Esqueleto className="h-4 w-56 max-w-full" />
                      <Esqueleto className="h-3 w-40" />
                    </div>
                    <Esqueleto className="h-9 w-20 rounded-[7px]" />
                  </li>
                ))}
              </ul>
            ) : consulta.error && !consulta.datos ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <p className="text-sm leading-5 text-on-surface-variant">
                  No pudimos cargar los comprobantes. {mensajeAmable(consulta.error)}
                </p>
                <button type="button" onClick={consulta.recargar} className={BOTON_SECUNDARIO}>
                  Reintentar
                </button>
              </div>
            ) : consulta.datos?.comprobantes.length ? (
              <ListaComprobantes comprobantes={consulta.datos.comprobantes} />
            ) : (
              <div className="px-5 py-5">
                <p className="text-sm font-medium leading-5 text-on-surface">Todavía no hay comprobantes</p>
                <p className="mt-1 text-sm leading-5 text-on-surface-variant">
                  Cuando se registre un pago de tu plan, su comprobante aparecerá aquí para descargarlo en PDF.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  )
}

/**
 * El plan al que se puede subir; en el más alto, lo que ya incluye el suyo y
 * el contacto con su asesor, para que la tarjeta no desaparezca sin más.
 */
function TarjetaSiguiente({ actual, colegio }: { actual: PlanKooaly; colegio?: string }) {
  const siguiente = planSiguiente(actual.clave)
  const plan = siguiente ?? actual

  return (
    <section aria-labelledby="facturacion-siguiente" className={`rounded-2xl p-6 ${TARJETA}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="facturacion-siguiente" className="text-lg font-semibold leading-7 text-on-surface">
              {siguiente ? `Mejora a ${siguiente.nombre}` : 'Lo que incluye tu plan'}
            </h2>
            {siguiente?.recomendado && (
              <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold leading-5 text-on-primary-container">
                Recomendado
              </span>
            )}
          </div>
          <p className="mt-1 text-sm leading-5 text-on-surface-variant">
            {siguiente ? precioCorto(siguiente) : plan.intro ?? plan.nota}
          </p>
        </div>
        <a
          href={siguiente ? enlaceCambioDePlan(siguiente, colegio) : enlaceAsesor(colegio)}
          target="_blank"
          rel="noopener noreferrer"
          className={BOTON_PRIMARIO}
        >
          {siguiente ? 'Mejorar plan' : 'Hablar con mi asesor'}
        </a>
      </div>

      <div className="my-5 h-px bg-outline-variant" />

      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {plan.funciones.map(funcion => (
          <li key={funcion} className="flex gap-2.5 text-sm leading-5 text-on-surface-variant">
            <Check size={16} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0 text-primary" />
            {funcion}
          </li>
        ))}
      </ul>
    </section>
  )
}

function ListaComprobantes({ comprobantes }: { comprobantes: ComprobantePlan[] }) {
  const [descargando, setDescargando] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  async function descargar(comprobante: ComprobantePlan) {
    if (descargando) return
    setDescargando(comprobante.id)
    setFallo(null)
    try {
      const archivo = await api.descargarComprobantePlan(comprobante.id)
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `comprobante-${comprobante.codigo}.pdf`
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setDescargando(null)
    }
  }

  return (
    <>
      <ul className="divide-y divide-outline-variant">
        {comprobantes.map(comprobante => (
          <li key={comprobante.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
            <FileText size={18} strokeWidth={2} aria-hidden className="shrink-0 text-on-surface-variant" />
            {/* `min-w-48`: por debajo, el importe y el botón bajan a su propio
                renglón en vez de estrujar el concepto en una columna. */}
            <div className="min-w-48 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={`text-sm font-medium leading-5 ${comprobante.anulado ? 'text-on-surface-variant line-through' : 'text-on-surface'}`}>
                  {comprobante.concepto}
                </p>
                {comprobante.anulado && (
                  <span className="rounded-full bg-error-container px-2 py-px text-[11px] font-semibold leading-4 text-error">
                    Anulado
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs leading-4 text-on-surface-variant">
                {comprobante.codigo} · Pagado el {instante(comprobante.pagadoEn)} · Del{' '}
                {dia(comprobante.periodoDesde)} al {dia(comprobante.periodoHasta)}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-4">
              <p className="text-sm font-semibold tabular-nums leading-5 text-on-surface">
                {importe(comprobante.monto, comprobante.moneda)}
              </p>
              <button
                type="button"
                onClick={() => void descargar(comprobante)}
                disabled={descargando !== null}
                aria-label={`Descargar el comprobante ${comprobante.codigo} en PDF`}
                className={`${BOTON_SECUNDARIO} px-3`}
              >
                {descargando === comprobante.id ? (
                  <Girador />
                ) : (
                  <Download size={16} strokeWidth={2} aria-hidden />
                )}
                PDF
              </button>
            </div>
          </li>
        ))}
      </ul>
      {fallo && (
        <p role="alert" className="mx-5 mb-4 rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">
          No se pudo descargar el comprobante. {fallo}
        </p>
      )}
    </>
  )
}
