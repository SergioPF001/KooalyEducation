import { useState } from 'react'
import { Plus, Trash2, Wallet, X } from 'lucide-react'
import { mensajeAmable } from '@kooaly/api'
import { panelAnimado, useModal } from '../ui/modal'
import { useAccionesPagos } from '../../datos'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta y baja de los medios con que caja registra los cobros:
   efectivo, transferencia, Yape… Misma ventana flotante que el
   alta de conceptos. La baja es lógica: los pagos ya hechos con
   ese medio lo siguen mostrando.
   ──────────────────────────────────────────────────────────── */

const VENTANA =
  'fixed bottom-24 right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6'

export function NuevoMedioForm({
  onGuardado,
  onCerrar,
}: {
  onGuardado: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const { crearMedio } = useAccionesPagos()
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    if (nombre.trim().length < 2) return setError('Poné el nombre del medio de pago.')
    setGuardando(true)
    try {
      await crearMedio(nombre.trim())
      onGuardado()
      cerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div role="dialog" aria-label="Nuevo medio de pago" className={`${VENTANA} ${panelAnimado(shown, 'esquina')}`}>
      <Cabecera titulo="Nuevo medio de pago" onCerrar={cerrar} />

      <form
        onSubmit={e => {
          e.preventDefault()
          void guardar()
        }}
      >
        <div className="flex h-11 w-full min-w-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
          <Wallet size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
          <input
            value={nombre}
            onChange={e => {
              setNombre(e.target.value.slice(0, 60))
              setError('')
            }}
            autoFocus
            placeholder="Ej. Transferencia BCP"
            aria-label="Nombre del medio de pago"
            className="h-full w-full bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
          />
        </div>

        <p className="px-1 pt-2.5 text-[11px] font-medium leading-4 text-on-surface-variant">
          Aparece al registrar un pago en caja, para dejar dicho por dónde entró el dinero.
        </p>

        {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

        <button type="submit" disabled={guardando} className={`${BOTON_PRIMARIO} mt-4 w-full`}>
          <Plus size={15} strokeWidth={2.25} />
          {guardando ? 'Creando…' : 'Crear medio'}
        </button>
      </form>
    </div>
  )
}

export function QuitarMedio({
  medio,
  onQuitado,
  onCerrar,
}: {
  medio: { id: string; nombre: string }
  onQuitado: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const { eliminarMedio } = useAccionesPagos()
  const [error, setError] = useState('')
  const [quitando, setQuitando] = useState(false)

  async function quitar() {
    setQuitando(true)
    try {
      await eliminarMedio(medio.id)
      onQuitado()
      cerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setQuitando(false)
    }
  }

  return (
    <div role="alertdialog" aria-label={`Eliminar ${medio.nombre}`} className={`${VENTANA} ${panelAnimado(shown, 'esquina')}`}>
      <Cabecera titulo={`¿Eliminar ${medio.nombre}?`} onCerrar={cerrar} />

      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        Deja de aparecer al registrar un pago. Los pagos que ya entraron por este medio lo
        conservan en su historial y en los reportes.
      </p>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={cerrar} className={`${BOTON_SECUNDARIO} flex-1`}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void quitar()}
          disabled={quitando}
          className={`${BOTON_PRIMARIO} flex-1`}
        >
          <Trash2 size={14} strokeWidth={2} />
          {quitando ? 'Eliminando…' : 'Eliminar'}
        </button>
      </div>
    </div>
  )
}

function Cabecera({ titulo, onCerrar }: { titulo: string; onCerrar: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 pb-4">
      <h2 className="min-w-0 truncate text-[15px] font-semibold text-on-surface">{titulo}</h2>
      <button
        type="button"
        onClick={onCerrar}
        aria-label="Cerrar"
        className="text-on-surface-variant transition-colors hover:text-on-surface"
      >
        <X size={18} strokeWidth={1.75} />
      </button>
    </header>
  )
}
