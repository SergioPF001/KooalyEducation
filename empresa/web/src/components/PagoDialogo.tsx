import { useEffect, useRef, useState } from 'react'
import { CircleCheck, CreditCard, FlaskConical, LoaderCircle, ShieldCheck } from 'lucide-react'
import KRGlue from '@lyracom/embedded-form-glue'
import { api, mensajeAmable } from '../lib/api'
import { soles } from '../lib/formato'
import { Aviso, Boton, Dialogo } from './ui'

type Orden =
  | { modo: 'simulado'; cobroId: string; monto: number; concepto: string }
  | { modo: 'izipay'; cobroId: string; monto: number; concepto: string; ordenId: string; formToken: string; clavePublica: string; endpoint: string }

type Etapa = 'preparando' | 'formulario' | 'verificando' | 'pagado' | 'rechazado' | 'pendiente' | 'error'

const TEMA_CSS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic-reset.css'
const TEMA_JS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/classic.js'

function cargarTema() {
  if (!document.querySelector(`link[href="${TEMA_CSS}"]`)) {
    const l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = TEMA_CSS
    document.head.appendChild(l)
  }
  if (!document.querySelector(`script[src="${TEMA_JS}"]`)) {
    const s = document.createElement('script')
    s.src = TEMA_JS
    document.head.appendChild(s)
  }
}

/**
 * Pago de un cobro de la suscripción. Con Izipay pinta el formulario
 * incrustado; en desarrollo (`PAGOS_MODO=simulado`) muestra un botón que
 * confirma el pago sin cobrar nada.
 */
export default function PagoDialogo({ cobroId, abierto, onCerrar, onPagado }: { cobroId: string; abierto: boolean; onCerrar: () => void; onPagado: () => void }) {
  const [orden, setOrden] = useState<Orden | null>(null)
  const [etapa, setEtapa] = useState<Etapa>('preparando')
  const [fallo, setFallo] = useState<string | null>(null)
  const [simulando, setSimulando] = useState(false)
  const avisado = useRef(false)

  const terminar = (estado: string) => {
    if (estado === 'pagado') {
      setEtapa('pagado')
      if (!avisado.current) {
        avisado.current = true
        onPagado()
      }
    } else setEtapa(estado === 'rechazado' ? 'rechazado' : 'pendiente')
  }

  useEffect(() => {
    if (!abierto) return
    avisado.current = false
    setEtapa('preparando')
    setFallo(null)
    api<Orden>(`/pagos/cobros/${cobroId}/orden`, 'POST')
      .then((o) => {
        setOrden(o)
        setEtapa('formulario')
      })
      .catch((e: unknown) => {
        setFallo(mensajeAmable(e))
        setEtapa('error')
      })
  }, [abierto, cobroId])

  // Formulario incrustado de Izipay: se monta con la orden y se desmonta al cerrar.
  useEffect(() => {
    if (etapa !== 'formulario' || orden?.modo !== 'izipay') return
    let vigente = true
    let kr: Awaited<ReturnType<typeof KRGlue.loadLibrary>>['KR'] | null = null
    void (async () => {
      try {
        cargarTema()
        const { KR } = await KRGlue.loadLibrary(orden.endpoint, orden.clavePublica)
        if (!vigente) return
        kr = KR
        await KR.setFormConfig({ formToken: orden.formToken, 'kr-language': 'es-ES' })
        await KR.onError((error) => setFallo(error.errorMessage))
        await KR.onSubmit((respuesta) => {
          setEtapa('verificando')
          void api<{ estado: string }>('/pagos/izipay/retorno', 'POST', {
            'kr-answer': respuesta.rawClientAnswer,
            'kr-hash': respuesta.hash,
            'kr-hash-algorithm': respuesta.hashAlgorithm,
          })
            .then((r) => terminar(r.estado))
            .catch((e: unknown) => {
              setFallo(`No pudimos verificar el resultado: ${mensajeAmable(e)}`)
              setEtapa('pendiente')
            })
          // Izipay exige `false` sincrónico para no redirigir.
          return false
        })
        const { result } = await KR.attachForm('#formulario-izipay')
        await KR.showForm(result.formId)
      } catch (e) {
        if (vigente) setFallo(mensajeAmable(e))
      }
    })()
    return () => {
      vigente = false
      void kr?.removeForms()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa === 'formulario', orden])

  // Si el resultado quedó en el aire, la IPN de Izipay todavía puede confirmarlo.
  useEffect(() => {
    if (etapa !== 'pendiente' || orden?.modo !== 'izipay') return
    const consultar = () =>
      api<{ estado: string }>(`/pagos/ordenes/${orden.ordenId}`)
        .then((r) => r.estado !== 'pendiente' && terminar(r.estado))
        .catch(() => undefined)
    const intervalo = window.setInterval(consultar, 5000)
    return () => window.clearInterval(intervalo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, orden])

  async function simular() {
    setSimulando(true)
    try {
      const r = await api<{ estado: string }>(`/pagos/cobros/${cobroId}/simular`, 'POST')
      terminar(r.estado)
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setSimulando(false)
    }
  }

  return (
    <Dialogo abierto={abierto} titulo="Pagar suscripción" onCerrar={onCerrar} ancho="max-w-md">
      {orden && etapa !== 'pagado' && (
        <div className="mb-5 rounded-2xl bg-surface-container-low p-4 ring-1 ring-outline-variant">
          <p className="text-sm text-on-surface-variant">{orden.concepto}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight">{soles(orden.monto)}</p>
        </div>
      )}
      {fallo && etapa !== 'pagado' && (
        <div className="mb-4">
          <Aviso tono="error">{fallo}</Aviso>
        </div>
      )}

      {etapa === 'preparando' && (
        <p className="flex items-center gap-2 py-6 text-sm text-on-surface-variant">
          <LoaderCircle size={18} className="animate-spin" /> Preparando el pago…
        </p>
      )}

      {etapa === 'formulario' && orden?.modo === 'simulado' && (
        <div className="flex flex-col gap-4">
          <Aviso tono="aviso" titulo="Modo de prueba">
            Esta instalación no tiene Izipay configurado (<code>PAGOS_MODO=simulado</code>). Confirmar registra el pago sin cobrar nada.
          </Aviso>
          <Boton onClick={() => void simular()} cargando={simulando} icono={<FlaskConical size={16} />} className="h-11">
            Confirmar pago de prueba
          </Boton>
        </div>
      )}

      {etapa === 'formulario' && orden?.modo === 'izipay' && (
        <div>
          <div id="formulario-izipay">
            <div className="kr-embedded" />
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-on-surface-variant">
            <ShieldCheck size={16} strokeWidth={2} /> Pago seguro procesado por Izipay. Kooaly no ve ni guarda los datos de tu tarjeta.
          </p>
        </div>
      )}

      {etapa === 'verificando' && (
        <p className="flex items-center gap-2 py-6 text-sm text-on-surface-variant">
          <LoaderCircle size={18} className="animate-spin" /> Confirmando el pago con Izipay…
        </p>
      )}

      {etapa === 'pagado' && (
        <div className="flex flex-col items-center py-4 text-center">
          <CircleCheck size={44} strokeWidth={1.75} className="text-success" />
          <p className="mt-3 text-lg font-semibold">¡Pago recibido!</p>
          <p className="mt-1 text-sm text-on-surface-variant">Te enviamos la confirmación por correo.</p>
          <Boton onClick={onCerrar} className="mt-6 w-full">Listo</Boton>
        </div>
      )}

      {etapa === 'rechazado' && (
        <div className="flex flex-col gap-4">
          <Aviso tono="error" titulo="El pago no se completó">El banco rechazó la operación. No se hizo ningún cargo; puedes intentarlo con otra tarjeta.</Aviso>
          <Boton variante="secundario" icono={<CreditCard size={16} />} onClick={() => { setEtapa('preparando'); setOrden(null); void api<Orden>(`/pagos/cobros/${cobroId}/orden`, 'POST').then((o) => { setOrden(o); setEtapa('formulario') }).catch((e: unknown) => { setFallo(mensajeAmable(e)); setEtapa('error') }) }}>
            Intentar de nuevo
          </Boton>
        </div>
      )}

      {etapa === 'pendiente' && (
        <Aviso tono="aviso" titulo="Estamos confirmando tu pago">
          Izipay aún no nos confirma el resultado. No vuelvas a pagar: esta ventana se actualizará sola y también te avisaremos por correo.
        </Aviso>
      )}
    </Dialogo>
  )
}
