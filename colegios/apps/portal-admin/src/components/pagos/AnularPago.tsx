import { useState } from 'react'
import { Ban, X } from 'lucide-react'
import { mensajeAmable } from '@kooaly/api'
import { panelAnimado, useModal } from '../ui/modal'
import { useAccionesPagos } from '../../datos'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Anular un cobro mal registrado. El backend ya lo permitía,
   pero ninguna pantalla lo ofrecía: un pago con el monto o el
   alumno equivocado no se podía deshacer. Misma ventana que la
   baja de un medio de pago.
   ──────────────────────────────────────────────────────────── */

const VENTANA =
  'fixed bottom-24 right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6'

export interface PagoPorAnular {
  id: string
  alumno: string
  monto: string
  comprobante: string | null
}

export function AnularPago({
  pago,
  onAnulado,
  onCerrar,
}: {
  pago: PagoPorAnular
  onAnulado: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const { anularPago } = useAccionesPagos()
  const [error, setError] = useState('')
  const [anulando, setAnulando] = useState(false)

  async function anular() {
    if (anulando) return
    setAnulando(true)
    try {
      await anularPago(pago.id)
      onAnulado()
      cerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setAnulando(false)
    }
  }

  return (
    <div
      role="alertdialog"
      aria-label={`Anular el pago de ${pago.alumno}`}
      className={`${VENTANA} ${panelAnimado(shown, 'esquina')}`}
    >
      <header className="flex items-center justify-between gap-3 pb-4">
        <h2 className="min-w-0 truncate text-[15px] font-semibold text-on-surface">
          ¿Anular el pago de {pago.monto}?
        </h2>
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </header>

      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        {pago.alumno}: los cargos que saldó vuelven a quedar por cobrar
        {pago.comprobante ? ` y la boleta ${pago.comprobante} queda anulada` : ''}. No se puede
        deshacer; si el cobro era correcto, tendrás que registrarlo otra vez.
      </p>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={cerrar} className={`${BOTON_SECUNDARIO} flex-1`}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void anular()}
          disabled={anulando}
          className={`${BOTON_PRIMARIO} flex-1`}
        >
          <Ban size={14} strokeWidth={2} />
          {anulando ? 'Anulando…' : 'Anular'}
        </button>
      </div>
    </div>
  )
}
