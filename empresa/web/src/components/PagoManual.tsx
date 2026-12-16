import { useState, type FormEvent } from 'react'
import { CircleCheck, Copy } from 'lucide-react'
import { api, mensajeAmable } from '../lib/api'
import { soles, TITULO_MEDIO } from '../lib/formato'
import type { FormasPago, MedioManual } from '../lib/tipos'
import { Aviso, Boton, Campo } from './ui'

/** Un dato para copiar: en el celular se paga desde otra app y nadie quiere memorizar 20 dígitos. */
function Dato({ etiqueta, valor, copiar }: { etiqueta: string; valor: string; copiar?: string }) {
  const [copiado, setCopiado] = useState(false)
  async function copiarlo() {
    try {
      await navigator.clipboard.writeText(copiar ?? valor)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 1800)
    } catch {
      /* Sin permiso de portapapeles el dato sigue a la vista. */
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-xs text-on-surface-variant">{etiqueta}</span>
        <span className="block text-sm font-semibold break-words tabular-nums">{valor}</span>
      </span>
      {copiar !== undefined && (
        <button type="button" onClick={() => void copiarlo()} aria-label={`Copiar ${etiqueta.toLowerCase()}`} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-outline-variant px-2.5 text-xs font-semibold hover:bg-surface-hover">
          <Copy size={14} strokeWidth={2.25} /> {copiado ? 'Copiado' : 'Copiar'}
        </button>
      )}
    </div>
  )
}

/**
 * Pagar por Yape, Plin o transferencia: a dónde enviar el dinero y el número de
 * operación para que el equipo lo confirme. Informar no da el cobro por pagado.
 */
export default function PagoManual({ cobroId, monto, medio, formas, onInformado, onVolver, onCerrar }: { cobroId: string; monto: number; medio: MedioManual; formas: FormasPago; onInformado: () => void; onVolver: () => void; onCerrar: () => void }) {
  const [operacion, setOperacion] = useState('')
  const [fallo, setFallo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState(false)
  const billetera = medio === 'transferencia' ? null : formas[medio]

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setFallo(null)
    try {
      await api(`/pagos/cobros/${cobroId}/informar`, 'POST', { metodo: medio, operacion: operacion.trim() })
      setListo(true)
      onInformado()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  if (listo)
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <CircleCheck size={44} strokeWidth={1.75} className="text-success" />
        <p className="mt-3 text-lg font-semibold">Recibimos tu aviso</p>
        <p className="mt-1 text-sm text-on-surface-variant">Comprobaremos que el pago llegó y verás la confirmación aquí mismo, con tu comprobante en Facturación.</p>
        <Boton onClick={onCerrar} className="mt-6 w-full">Listo</Boton>
      </div>
    )

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">
        {medio === 'transferencia' ? 'Transfiere' : `Desde tu app de ${TITULO_MEDIO[medio]}, envía`} <span className="font-semibold text-on-surface">{soles(monto)}</span> {medio === 'transferencia' ? 'a una de estas cuentas.' : 'a este número.'}
      </p>
      {billetera && (
        <div className="divide-y divide-outline-variant rounded-[8px] border border-outline-variant px-4">
          <Dato etiqueta="Número" valor={billetera.numero.replace(/(\d{3})(?=\d)/g, '$1 ')} copiar={billetera.numero} />
          <Dato etiqueta="A nombre de" valor={billetera.titular} />
        </div>
      )}
      {medio === 'transferencia' &&
        formas.cuentas.map((c) => (
          <div key={c.banco + c.numero} className="divide-y divide-outline-variant rounded-[8px] border border-outline-variant px-4">
            <Dato etiqueta={`Cuenta ${c.banco}`} valor={c.numero} copiar={c.numero} />
            {c.cci && <Dato etiqueta="CCI (desde otro banco)" valor={c.cci} copiar={c.cci} />}
            <Dato etiqueta="A nombre de" valor={c.titular} />
          </div>
        ))}
      {fallo && <Aviso tono="error">{fallo}</Aviso>}
      <Campo etiqueta="N.º de operación" value={operacion} onChange={(e) => setOperacion(e.target.value)} required minLength={4} maxLength={40} autoComplete="off" ayuda="Aparece en la constancia al terminar el pago." />
      <div className="flex gap-2">
        <Boton variante="secundario" onClick={onVolver} className="h-11">Volver</Boton>
        <Boton type="submit" cargando={enviando} className="h-11 flex-1">Ya pagué</Boton>
      </div>
    </form>
  )
}
