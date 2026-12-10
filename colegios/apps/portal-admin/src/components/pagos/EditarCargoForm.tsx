import { useState } from 'react'
import { CalendarDays, Check, Coins, X, type LucideIcon } from 'lucide-react'
import { mensajeAmable, SelectorFecha } from '@kooaly/api'
import { panelAnimado, useModal } from '../ui/modal'
import { useAccionesPagos } from '../../datos'
import { soles, type Cargo } from '../../data/reportes'
import { BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Corrección de un cargo abierto del alumno: el importe y la
   fecha límite. Misma ventana flotante que el alta de conceptos.

   El cambio se guarda en el servidor y desde ahí llega solo al
   reporte del alumno, al panel de pagos y al portal de padres.
   Lo ya cobrado manda: el servidor rechaza dejar el cargo por
   debajo de lo pagado, y aquí se avisa antes de intentarlo.
   ──────────────────────────────────────────────────────────── */

export default function EditarCargoForm({
  cargo,
  onGuardado,
  onCerrar,
}: {
  cargo: Cargo
  onGuardado: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const { editarCargo } = useAccionesPagos()

  const [monto, setMonto] = useState(String(cargo.montoBruto))
  const [vence, setVence] = useState(cargo.venceDia)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  /* La beca se conserva como proporción: con otro importe, el neto que
     pagará la familia se mueve igual. */
  const proporcion = cargo.montoBruto > 0 ? cargo.descuento / cargo.montoBruto : 0
  const importe = Number(monto)
  const neto = Number.isFinite(importe) ? importe - importe * proporcion : 0

  async function guardar() {
    if (!Number.isFinite(importe) || importe <= 0) {
      return setError('El importe tiene que ser mayor a cero.')
    }
    if (!vence) return setError('Elegí la fecha límite de pago.')
    if (neto < cargo.pagado) {
      return setError(`Ya pagó ${soles(cargo.pagado)}; el cargo no puede quedar por debajo.`)
    }

    const cambios = {
      ...(importe !== cargo.montoBruto ? { monto: importe } : {}),
      ...(vence !== cargo.venceDia ? { venceEn: vence } : {}),
    }
    if (Object.keys(cambios).length === 0) return cerrar()

    setGuardando(true)
    try {
      await editarCargo(cargo.id, cambios)
      onGuardado()
      cerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Editar ${cargo.concepto}`}
      className={`fixed bottom-24 right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6 ${panelAnimado(
        shown,
        'esquina'
      )}`}
    >
      <header className="flex items-start justify-between gap-3 pb-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-on-surface">Editar cargo</h2>
          <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
            {cargo.concepto}
            {cargo.detalle !== '—' ? ` · ${cargo.detalle}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </header>

      <div className="space-y-2.5">
        <Campo icono={Coins}>
          <span className="mr-1 text-xs font-medium text-on-surface-variant">S/</span>
          <input
            value={monto}
            onChange={e => {
              setMonto(e.target.value.replace(/[^\d.]/g, ''))
              setError('')
            }}
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Importe del cargo"
            className="h-full w-full bg-transparent text-xs font-medium tabular-nums text-on-surface outline-none placeholder:text-on-surface-variant"
          />
        </Campo>

        <Campo icono={CalendarDays}>
          <SelectorFecha
            modo="fecha"
            valor={vence}
            onCambio={valor => {
              setVence(valor)
              setError('')
            }}
            etiqueta="Fecha límite de pago"
            placeholder="Fecha límite"
            sinIcono
            className="flex h-full w-full min-w-0 items-center text-left text-xs font-medium tabular-nums outline-none"
          />
        </Campo>

        <p className="px-1 text-[11px] font-medium leading-4 text-on-surface-variant">
          {cargo.descuento > 0
            ? `Tiene beca: con este importe pagará ${soles(Math.max(neto, 0))}. `
            : ''}
          {cargo.pagado > 0
            ? `Ya pagó ${soles(cargo.pagado)} de este cargo.`
            : 'El cambio se ve al instante en su reporte y en el portal de padres.'}
        </p>
      </div>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <button
        type="button"
        onClick={() => void guardar()}
        disabled={guardando}
        className={`${BOTON_PRIMARIO} mt-4 w-full`}
      >
        <Check size={15} strokeWidth={2.25} />
        {guardando ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </div>
  )
}

/** Campo del formulario: píldora con borde e icono a la izquierda. */
function Campo({ icono: Icono, children }: { icono: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="relative flex h-11 w-full min-w-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
      <Icono size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
      {children}
    </div>
  )
}
