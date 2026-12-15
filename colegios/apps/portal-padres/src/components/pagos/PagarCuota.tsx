import { useEffect, useRef, useState } from 'react'
import { Building2, Check, CircleCheck, Copy, CreditCard, LoaderCircle, Smartphone, X } from 'lucide-react'
import KRGlue from '@lyracom/embedded-form-glue'
import { api, mensajeAmable, type FormasDePago, type OrdenIzipay } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Pagar una pensión.

   Arriba, el pago en línea con Izipay —tarjeta, Yape o Plin—
   si el colegio lo activó: el servidor abre la orden, calcula
   el importe y entrega el token del formulario; el formulario
   es el de Izipay, así que los datos de la tarjeta nunca pasan
   por el portal. Al terminar, el resultado firmado vuelve al
   servidor, que registra el pago con su boleta.

   Abajo, las cuentas, el Yape y el Plin del colegio para quien
   prefiere transferir.
   ──────────────────────────────────────────────────────────── */

/* La librería es CommonJS: al compilar para producción, el `import` entrega el
   módulo entero y la librería queda un nivel más adentro, en `default`. */
const Krypton = (KRGlue as unknown as { default?: typeof KRGlue }).default ?? KRGlue

/** Tema del formulario, el mismo que usan los ejemplos oficiales de Izipay. */
const TEMA_CSS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic-reset.css'
const TEMA_JS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic.js'

const BOTON_PRIMARIO =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-[7px] bg-action px-4 text-[13px] font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'

type Etapa = 'inicio' | 'abriendo' | 'formulario' | 'verificando' | 'pendiente' | 'pagado' | 'rechazado'

const soles = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Carga una sola vez la hoja y el script del tema. */
function cargarTema() {
  if (!document.querySelector(`link[href="${TEMA_CSS}"]`)) {
    const hoja = document.createElement('link')
    hoja.rel = 'stylesheet'
    hoja.href = TEMA_CSS
    document.head.appendChild(hoja)
  }
  if (!document.querySelector(`script[src="${TEMA_JS}"]`)) {
    const script = document.createElement('script')
    script.src = TEMA_JS
    document.head.appendChild(script)
  }
}

export default function PagarCuota({
  matriculaId,
  cargo,
  formas,
  onPagado,
  onCerrar,
}: {
  matriculaId: string
  cargo: { id: string; titulo: string; monto: string }
  formas: FormasDePago | null | undefined
  onPagado: () => void
  onCerrar: () => void
}) {
  const [etapa, setEtapa] = useState<Etapa>('inicio')
  const [orden, setOrden] = useState<OrdenIzipay | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const cerrarRef = useRef(onCerrar)
  const pagoAvisado = useRef(false)
  cerrarRef.current = onCerrar

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarRef.current()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [])

  async function abrirOrden() {
    setEtapa('abriendo')
    setFallo(null)
    try {
      const nueva = await api.crearOrdenIzipay({ matriculaId, cargoId: cargo.id })
      setOrden(nueva)
      setEtapa(nueva.reutilizada ? 'pendiente' : 'formulario')
    } catch (problema) {
      setFallo(mensajeAmable(problema))
      setEtapa('inicio')
    }
  }

  /* El formulario de Izipay se monta cuando hay orden y se desmonta al cerrar. */
  useEffect(() => {
    if (etapa !== 'formulario' || !orden) return
    let vigente = true
    let kr: Awaited<ReturnType<typeof KRGlue.loadLibrary>>['KR'] | null = null

    void (async () => {
      try {
        cargarTema()
        const { KR } = await Krypton.loadLibrary(orden.endpoint, orden.clavePublica)
        if (!vigente) return
        kr = KR
        await KR.setFormConfig({ formToken: orden.formToken, 'kr-language': 'es-ES' })
        await KR.onError(error => setFallo(error.errorMessage))
        await KR.onSubmit(respuesta => {
          setEtapa('verificando')
          void (async () => {
            try {
              const { estado } = await api.retornoIzipay({
                'kr-answer': respuesta.rawClientAnswer,
                'kr-hash': respuesta.hash,
                'kr-hash-algorithm': respuesta.hashAlgorithm,
              })
              if (estado === 'pagado') {
                setEtapa('pagado')
                if (!pagoAvisado.current) { pagoAvisado.current = true; onPagado() }
              } else if (estado === 'rechazado') {
                setEtapa('rechazado')
              } else {
                setEtapa('pendiente')
              }
            } catch (problema) {
              setFallo(`No se pudo verificar el resultado: ${mensajeAmable(problema)}`)
              setEtapa('pendiente')
            }
          })()
          /* KR exige false de forma sincrónica para evitar la redirección. */
          return false
        })
        const { result } = await KR.attachForm('#formulario-izipay')
        await KR.showForm(result.formId)
      } catch {
        /* Aquí no falla nuestra API, sino la carga del formulario de Izipay:
           un bloqueador de anuncios o la red. «Error inesperado» no decía qué
           hacer, y la familia tiene las cuentas del colegio justo debajo. */
        if (vigente) {
          setFallo(
            'No se pudo abrir el formulario de Izipay. Desactiva el bloqueador de anuncios y vuelve a intentarlo, o paga con los datos de abajo.'
          )
        }
      }
    })()

    return () => {
      vigente = false
      void kr?.removeForms()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa === 'formulario', orden])

  useEffect(() => {
    if (etapa !== 'pendiente' || !orden) return
    let vigente = true
    const consultar = async () => {
      try {
        const resultado = await api.estadoOrdenIzipay(orden.ordenId)
        if (!vigente) return
        if (resultado.estado === 'pagado') {
          setEtapa('pagado')
          if (!pagoAvisado.current) { pagoAvisado.current = true; onPagado() }
        } else if (resultado.estado === 'rechazado') setEtapa('rechazado')
      } catch { /* La IPN todavía puede confirmar el pago. */ }
    }
    void consultar()
    const intervalo = window.setInterval(() => void consultar(), 5000)
    return () => { vigente = false; window.clearInterval(intervalo) }
  }, [etapa, orden, onPagado])

  const hayOtras = Boolean(formas && (formas.cuentasBancarias.length || formas.yape || formas.plin))

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pagar ${cargo.titulo}`}
        onClick={e => e.stopPropagation()}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] bg-surface sombra-modal sm:max-w-[480px] sm:rounded-[20px]"
      >
        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-on-surface">Pagar {cargo.titulo}</h2>
            <p className="mt-0.5 text-[13px] text-on-surface-variant">Saldo de esta cuota: {cargo.monto}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-on-surface-variant transition-colors hover:text-on-surface">
            <X size={20} strokeWidth={1.75} />
          </button>
        </header>

        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-5 pb-5">
          {/* ── En línea ─────────────────────────────── */}
          {formas?.pagoEnLinea && (
            <section className="flex flex-col gap-3">
              {etapa === 'inicio' || etapa === 'abriendo' ? (
                <>
                  <p className="text-[13px] text-on-surface-variant">
                    Pagá ahora con tarjeta, Yape o Plin. Al confirmarse el pago, verás la boleta en tu historial.
                  </p>
                  <button type="button" onClick={() => void abrirOrden()} disabled={etapa === 'abriendo'} className={BOTON_PRIMARIO}>
                    {etapa === 'abriendo' ? <LoaderCircle size={16} className="animate-spin" /> : <CreditCard size={16} strokeWidth={2} />}
                    {etapa === 'abriendo' ? 'Preparando el pago…' : 'Pagar en línea'}
                  </button>
                </>
              ) : etapa === 'pagado' ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <CircleCheck size={40} strokeWidth={1.75} className="text-tertiary" />
                  <p className="text-[15px] font-bold text-on-surface">Pago registrado</p>
                  <p className="text-[13px] text-on-surface-variant">
                    Tu boleta ya está en el historial de pagos.
                  </p>
                </div>
              ) : etapa === 'rechazado' ? (
                <div className="flex flex-col gap-3">
                  <p className="text-[13px] font-medium text-error">
                    Izipay rechazó este intento. Podés intentarlo de nuevo.
                  </p>
                  <button type="button" onClick={() => void abrirOrden()} className={BOTON_PRIMARIO}>
                    Intentar de nuevo
                  </button>
                </div>
              ) : etapa === 'pendiente' ? (
                <div className="rounded-[10px] bg-surface-container-low p-4 text-[13px] text-on-surface">
                  Estamos verificando este pago. No inicies otro cobro hasta que aparezca en el historial o tesorería confirme el resultado.
                </div>
              ) : (
                <>
                  {orden && (
                    <div className="rounded-[10px] bg-surface-container-low p-3">
                      {orden.conceptos.length > 1 && (
                        <p className="pb-2 text-[11px] text-on-surface-variant">
                          Los pagos se aplican desde la cuota más antigua, así que también se salda lo anterior:
                        </p>
                      )}
                      <ul className="flex flex-col gap-1">
                        {orden.conceptos.map((c, i) => (
                          <li key={i} className="flex justify-between gap-3 text-[13px]">
                            <span className="min-w-0 truncate text-on-surface-variant">{c.concepto}</span>
                            <span className="shrink-0 tabular-nums text-on-surface">{soles(c.saldo)}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 flex justify-between border-t border-outline-variant pt-2 text-[13px] font-bold text-on-surface">
                        <span>Total</span>
                        <span className="tabular-nums">{soles(orden.monto)}</span>
                      </p>
                    </div>
                  )}
                  {etapa === 'verificando' && (
                    <p className="flex items-center gap-2 text-[13px] text-on-surface-variant">
                      <LoaderCircle size={15} className="animate-spin" />
                      Confirmando el pago…
                    </p>
                  )}
                  {/* El formulario lo pinta Izipay dentro de este contenedor. */}
                  <div id="formulario-izipay" className={etapa === 'verificando' ? 'hidden' : 'flex justify-center'}>
                    <div className="kr-embedded" />
                  </div>
                </>
              )}
              {fallo && <p role="alert" className="text-[12px] font-medium text-error">{fallo}</p>}
            </section>
          )}

          {/* ── Otras formas ─────────────────────────── */}
          {hayOtras && formas ? (
            <section className="flex flex-col gap-3">
              {formas.pagoEnLinea && <div className="h-px bg-outline-variant" />}
              <h3 className="text-[13px] font-bold text-on-surface">
                {formas.pagoEnLinea ? 'O transferí a las cuentas del colegio' : 'Cómo pagar'}
              </h3>

              {formas.cuentasBancarias.map((c, i) => (
                <div key={i} className="flex flex-col gap-1 rounded-[10px] bg-surface-container-low p-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                    <Building2 size={15} strokeWidth={1.75} className="text-on-surface-variant" />
                    {c.banco} · {c.tipo === 'ahorros' ? 'Ahorros' : 'Corriente'} en {c.moneda === 'PEN' ? 'soles' : 'dólares'}
                  </p>
                  <Dato rotulo="Cuenta" valor={c.numero} />
                  {c.cci && <Dato rotulo="CCI" valor={c.cci} />}
                  <p className="text-[12px] text-on-surface-variant">Titular: {c.titular}</p>
                </div>
              ))}

              {[
                { nombre: 'Yape', billetera: formas.yape },
                { nombre: 'Plin', billetera: formas.plin },
              ].map(({ nombre, billetera }) =>
                billetera ? (
                  <div key={nombre} className="flex flex-col gap-1 rounded-[10px] bg-surface-container-low p-3">
                    <p className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                      <Smartphone size={15} strokeWidth={1.75} className="text-on-surface-variant" />
                      {nombre}
                    </p>
                    <Dato rotulo="Número" valor={billetera.numero} />
                    <p className="text-[12px] text-on-surface-variant">A nombre de {billetera.titular}</p>
                  </div>
                ) : null
              )}

              {formas.instrucciones && (
                <p className="text-[12px] leading-5 text-on-surface-variant">{formas.instrucciones}</p>
              )}
            </section>
          ) : (
            !formas?.pagoEnLinea && (
              <p className="py-4 text-[13px] text-on-surface-variant">
                El colegio todavía no publicó cómo pagar en línea. Consultá con tesorería.
              </p>
            )
          )}
        </div>
      </div>
    </div>
  )
}

/** Un número que se copia con un toque: cuenta, CCI o celular. */
function Dato({ rotulo, valor }: { rotulo: string; valor: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <p className="flex items-center justify-between gap-3 text-[13px]">
      <span className="text-on-surface-variant">{rotulo}</span>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(valor).then(() => {
            setCopiado(true)
            window.setTimeout(() => setCopiado(false), 1500)
          })
        }}
        className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-on-surface"
        aria-label={`Copiar ${rotulo} ${valor}`}
      >
        {valor}
        {copiado ? (
          <Check size={13} strokeWidth={2} className="text-tertiary" />
        ) : (
          <Copy size={13} strokeWidth={1.75} className="text-on-surface-variant" />
        )}
      </button>
    </p>
  )
}
