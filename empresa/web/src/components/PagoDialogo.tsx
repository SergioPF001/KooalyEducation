import { useEffect, useRef, useState } from 'react'
import { Check, CircleCheck, CreditCard, FlaskConical, Landmark, LoaderCircle, MessageCircle, Smartphone } from 'lucide-react'
import { api, mensajeAmable } from '../lib/api'
import { mediosDe, soles, TITULO_MEDIO } from '../lib/formato'
import type { FormasPago, MedioManual, MetodoPago } from '../lib/tipos'
import { Aviso, Boton, Dialogo, unir } from './ui'
import PagoManual from './PagoManual'
import FormularioIzipay, { type RespuestaFormulario } from './FormularioIzipay'

type Orden =
  | { modo: 'simulado' | 'inactivo'; cobroId: string; monto: number; concepto: string }
  | { modo: 'izipay'; cobroId: string; monto: number; concepto: string; ordenId: string; formToken: string; clavePublica: string; endpoint: string }

type Etapa = 'preparando' | 'elegir' | 'formulario' | 'manual' | 'verificando' | 'pagado' | 'rechazado' | 'pendiente' | 'error'

function IconoMedio({ id }: { id: string }) {
  const Icono = id === 'yape' || id === 'plin' ? Smartphone : id === 'transferencia' ? Landmark : CreditCard
  return <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
}

/** Producción sin la pasarela conectada todavía: se explica cómo pagar, no se enseña un formulario que no cobra. */
export function PagoEnLineaPronto({ asunto }: { asunto: string }) {
  return (
    <div className="flex flex-col gap-4">
      <Aviso tono="info" titulo="El pago con tarjeta estará disponible muy pronto">
        Mientras terminamos de habilitarlo, puedes pagar por transferencia. Escríbenos y te enviamos los datos; cuando confirmemos el pago, tu comprobante aparecerá en Facturación.
      </Aviso>
      <a
        href={`https://wa.me/51955248473?text=${encodeURIComponent(asunto)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-on-surface px-4 text-sm font-semibold text-surface"
      >
        <MessageCircle size={16} /> Pedir los datos por WhatsApp
      </a>
    </div>
  )
}

/** Una tarjeta guardada en una línea: marca, últimos 4 y vencimiento. */
export function TextoTarjeta({ m }: { m: MetodoPago }) {
  return (
    <span className="min-w-0">
      <span className="block text-sm font-semibold">
        {m.marca} •••• {m.ultimos4}
      </span>
      <span className="block text-xs text-on-surface-variant">
        {m.vence_mes && m.vence_anio ? `Vence ${String(m.vence_mes).padStart(2, '0')}/${String(m.vence_anio).slice(-2)}` : 'Tarjeta guardada'}
        {m.predeterminado && ' · Predeterminada'}
      </span>
    </span>
  )
}

interface DatosPago {
  cobroId: string
  monto: number
  concepto: string
  onCerrar: () => void
  /** El cobro quedó pagado, o el cliente informó un pago por fuera. */
  onPagado: () => void
}

/** El pago en una ventana, desde la suscripción. El checkout lo usa sin ella. */
export default function PagoDialogo({ abierto, ...pago }: DatosPago & { abierto: boolean }) {
  return (
    <Dialogo abierto={abierto} titulo="Pagar suscripción" onCerrar={pago.onCerrar} ancho="max-w-md">
      {abierto && <PagoPanel key={pago.cobroId} {...pago} />}
    </Dialogo>
  )
}

/**
 * Pago de un cobro de la suscripción: con una tarjeta guardada (un toque), con
 * una nueva en el formulario de Izipay, que ofrece guardarla, o por Yape, Plin
 * o transferencia a las cuentas que el equipo haya configurado. En
 * desarrollo (`PAGOS_MODO=simulado`) un botón confirma sin cobrar.
 */
export function PagoPanel({ cobroId, monto, concepto, resumen = true, onCerrar, onPagado }: DatosPago & { resumen?: boolean }) {
  const [tarjetas, setTarjetas] = useState<MetodoPago[]>([])
  const [formas, setFormas] = useState<FormasPago | null>(null)
  /** El id de una tarjeta guardada, `nueva` o un medio fuera de la pasarela. */
  const [elegida, setElegida] = useState<string>('nueva')
  const [orden, setOrden] = useState<Orden | null>(null)
  const [etapa, setEtapa] = useState<Etapa>('preparando')
  const [fallo, setFallo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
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
    void Promise.all([
      api<MetodoPago[]>('/metodos-pago').catch(() => [] as MetodoPago[]),
      api<FormasPago>('/formas-pago').catch(() => null),
    ]).then(([lista, medios]) => {
      setTarjetas(lista)
      setFormas(medios)
      setElegida(lista.find((m) => m.predeterminado)?.id ?? lista[0]?.id ?? 'nueva')
      setEtapa('elegir')
    })
  }, [])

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

  const medios = mediosDe(formas)
  const manual = medios.find((m) => m === elegida)

  async function continuar() {
    if (manual) {
      setFallo(null)
      setEtapa('manual')
      return
    }
    setOcupado(true)
    setFallo(null)
    try {
      if (elegida !== 'nueva') {
        const r = await api<Orden | { estado: string }>(`/pagos/cobros/${cobroId}/con-tarjeta`, 'POST', { metodoPagoId: elegida })
        if ('estado' in r) terminar(r.estado)
        else {
          setOrden(r)
          setEtapa('formulario')
        }
      } else {
        setOrden(await api<Orden>(`/pagos/cobros/${cobroId}/orden`, 'POST'))
        setEtapa('formulario')
      }
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(false)
    }
  }

  async function simular() {
    setOcupado(true)
    try {
      terminar((await api<{ estado: string }>(`/pagos/cobros/${cobroId}/simular`, 'POST')).estado)
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(false)
    }
  }

  function retorno(respuesta: RespuestaFormulario) {
    setEtapa('verificando')
    api<{ estado: string }>('/pagos/izipay/retorno', 'POST', respuesta)
      .then((r) => terminar(r.estado))
      .catch((e: unknown) => {
        setFallo(`No pudimos verificar el resultado: ${mensajeAmable(e)}`)
        setEtapa('pendiente')
      })
  }

  return (
    <>
      {resumen && etapa !== 'pagado' && (
        <div className="mb-5 rounded-[9px] bg-surface-container-low p-4 ring-1 ring-outline-variant">
          <p className="text-sm text-on-surface-variant">{concepto}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight">{soles(monto)}</p>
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

      {etapa === 'elegir' && (
        <div className="flex flex-col gap-4">
          {tarjetas.length + medios.length > 0 && (
            <div role="radiogroup" aria-label="Medio de pago" className="flex flex-col gap-2">
              {[...tarjetas.map((m) => ({ id: m.id, m })), { id: 'nueva', m: null }, ...medios.map((id) => ({ id, m: null }))].map(({ id, m }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={elegida === id}
                  onClick={() => setElegida(id)}
                  className={unir(
                    'flex items-center gap-3 rounded-[8px] border px-4 py-3 text-left transition-colors',
                    elegida === id ? 'border-on-surface ring-1 ring-on-surface' : 'border-outline-variant hover:border-border-hover',
                  )}
                >
                  <IconoMedio id={id} />
                  <span className="min-w-0 flex-1">{m ? <TextoTarjeta m={m} /> : <span className="text-sm font-semibold">{id !== 'nueva' ? TITULO_MEDIO[id as MedioManual] : tarjetas.length ? 'Usar otra tarjeta' : 'Tarjeta de crédito o débito'}</span>}</span>
                  {elegida === id && <Check size={16} strokeWidth={3} className="shrink-0" />}
                </button>
              ))}
            </div>
          )}
          <Boton onClick={() => void continuar()} cargando={ocupado} className="h-11">
            {elegida === 'nueva' || manual ? 'Continuar' : `Pagar ${soles(monto)}`}
          </Boton>
        </div>
      )}

      {etapa === 'manual' && manual && formas && (
        <PagoManual cobroId={cobroId} monto={monto} medio={manual} formas={formas} onInformado={onPagado} onVolver={() => setEtapa('elegir')} onCerrar={onCerrar} />
      )}

      {etapa === 'formulario' && orden?.modo === 'inactivo' && <PagoEnLineaPronto asunto={`Hola, quiero pagar por transferencia mi suscripción de Kooaly: ${concepto} (${soles(monto)}).`} />}

      {etapa === 'formulario' && orden?.modo === 'simulado' && (
        <div className="flex flex-col gap-4">
          <Aviso tono="aviso" titulo="Modo de prueba">
            Esta instalación no tiene Izipay configurado (<code>PAGOS_MODO=simulado</code>). Confirmar registra el pago sin cobrar nada.
          </Aviso>
          <Boton onClick={() => void simular()} cargando={ocupado} icono={<FlaskConical size={16} />} className="h-11">
            Confirmar pago de prueba
          </Boton>
        </div>
      )}

      {etapa === 'formulario' && orden?.modo === 'izipay' && (
        <FormularioIzipay endpoint={orden.endpoint} clavePublica={orden.clavePublica} formToken={orden.formToken} alEnviar={retorno} alFallar={setFallo} />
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
          <p className="mt-1 text-sm text-on-surface-variant">Te enviamos la confirmación por correo y el comprobante ya está en Facturación.</p>
          <Boton onClick={onCerrar} className="mt-6 w-full">Listo</Boton>
        </div>
      )}

      {etapa === 'rechazado' && (
        <div className="flex flex-col gap-4">
          <Aviso tono="error" titulo="El pago no se completó">El banco rechazó la operación. No se hizo ningún cargo; puedes intentarlo con otra tarjeta.</Aviso>
          <Boton variante="secundario" icono={<CreditCard size={16} />} onClick={() => { setOrden(null); setEtapa('elegir') }}>
            Intentar de nuevo
          </Boton>
        </div>
      )}

      {etapa === 'pendiente' && (
        <Aviso tono="aviso" titulo="Estamos confirmando tu pago">
          Izipay aún no nos confirma el resultado. No vuelvas a pagar: esta ventana se actualizará sola y también te avisaremos por correo.
        </Aviso>
      )}
    </>
  )
}
