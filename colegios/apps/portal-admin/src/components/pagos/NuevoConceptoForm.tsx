import { useState } from 'react'
import { CalendarRange, Coins, Plus, Tag, X, type LucideIcon } from 'lucide-react'
import { mensajeAmable, type ConceptoCobrable } from '@kooaly/api'
import SelectMenu from '../ui/SelectMenu'
import { panelAnimado, useModal } from '../ui/modal'
import { useAccionesPagos } from '../../datos'
import { BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta de un concepto de pago, en la misma ventana flotante que
   usa el horario de las aulas: entra desde la esquina inferior
   derecha y se cierra con Escape.

   El concepto se guarda en el servidor. Antes solo se sumaba a
   una lista en memoria: aparecía en la tabla, se podía elegir al
   cobrar y desaparecía al recargar la página.
   ──────────────────────────────────────────────────────────── */

/** Las tres que admite la base; el rótulo es lo único que cambia. */
const PERIODICIDADES = [
  { valor: 'mensual', etiqueta: 'Mensual' },
  { valor: 'anual', etiqueta: 'Anual' },
  { valor: 'unica', etiqueta: 'Pago único' },
] as const

export default function NuevoConceptoForm({
  onGuardado,
  onCerrar,
  concepto,
}: {
  onGuardado: () => void
  onCerrar: () => void
  /** Si llega, el mismo panel modifica el concepto existente. */
  concepto?: ConceptoCobrable
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const { crearConcepto, editarConcepto } = useAccionesPagos()
  const editando = Boolean(concepto)

  const [nombre, setNombre] = useState(concepto?.nombre ?? '')
  const [monto, setMonto] = useState(concepto ? String(concepto.montoBase) : '')
  const [periodicidad, setPeriodicidad] = useState<'mensual' | 'anual' | 'unica'>(
    (concepto?.periodicidad as 'mensual' | 'anual' | 'unica' | undefined) ?? 'mensual'
  )
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    const importe = Number(monto)
    if (!nombre.trim()) return setError('Poné el nombre del concepto.')
    if (!Number.isFinite(importe) || importe < 0) {
      return setError('El monto debe ser cero o mayor.')
    }

    setGuardando(true)
    try {
      if (concepto) {
        await editarConcepto(concepto.id, { nombre: nombre.trim(), montoBase: importe })
      } else {
        await crearConcepto({
          nombre: nombre.trim(),
          periodicidad,
          montoBase: importe,
        })
      }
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
      aria-label={editando ? 'Editar concepto de pago' : 'Nuevo concepto de pago'}
      className={`fixed bottom-24 right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6 ${panelAnimado(
        shown,
        'esquina'
      )}`}
    >
      <header className="flex items-center justify-between gap-3 pb-4">
        <h2 className="text-[15px] font-semibold text-on-surface">
          {editando ? 'Editar concepto' : 'Nuevo concepto'}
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

      <div className="space-y-2.5">
        <Campo icono={Tag}>
          <input
            value={nombre}
            onChange={e => {
              setNombre(e.target.value)
              setError('')
            }}
            placeholder="Nombre del concepto"
            aria-label="Nombre del concepto"
            className="h-full w-full bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
          />
        </Campo>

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
            aria-label="Monto del concepto"
            className="h-full w-full bg-transparent text-xs font-medium tabular-nums text-on-surface outline-none placeholder:text-on-surface-variant"
          />
        </Campo>

        <SelectMenu
          icono={CalendarRange}
          etiqueta="Periodicidad"
          valor={periodicidad}
          onCambio={valor => setPeriodicidad(valor as 'mensual' | 'anual' | 'unica')}
          opciones={PERIODICIDADES.map(p => ({ valor: p.valor, etiqueta: p.etiqueta }))}
          deshabilitado={editando}
        />

        <p className="px-1 text-[11px] font-medium leading-4 text-on-surface-variant">
          {editando
            ? 'El monto se aplicará en cargos emitidos a partir de la siguiente generación. Los ya emitidos y pagados no cambian.'
            : periodicidad === 'mensual'
            ? 'Los mensuales entran en el cronograma: se le emiten a cada matrícula todos los meses del año lectivo.'
            : 'Se carga a un alumno cuando corresponde, desde el registro de pago.'}
        </p>
      </div>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <button
        type="button"
        onClick={() => void guardar()}
        disabled={guardando}
        className={`${BOTON_PRIMARIO} mt-4 w-full`}
      >
        <Plus size={15} strokeWidth={2.25} />
        {guardando ? (editando ? 'Guardando…' : 'Creando…') : (editando ? 'Guardar cambios' : 'Crear concepto')}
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
