import { useEffect, useRef, useState } from 'react'
import { CalendarRange, Check, ChevronDown } from 'lucide-react'
import { usePeriodoTemario, useRotuloPeriodo } from '../periodos'
import type { Periodo } from '../tipos'

/**
 * El bimestre que se está mirando, como en «Mis notas»: un botón con el
 * rótulo y el valor —«Bimestre: 3»— que abre la lista de los del año, con el
 * elegido marcado. Se cierra con Escape o al hacer clic fuera.
 *
 * Dice «Bimestre» o «Trimestre» según lo que haya configurado el colegio, y
 * cada opción se nombra igual que en el temario: «Bimestre 2».
 */
export function SelectorBimestre({
  periodos,
  valor,
  onCambio,
}: {
  periodos: Periodo[]
  /** Id del periodo activo; puede no calzar con ninguno mientras carga. */
  valor: string | undefined
  onCambio: (id: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const envolturaRef = useRef<HTMLDivElement>(null)
  const { singular } = useRotuloPeriodo()
  const nombrar = usePeriodoTemario()

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      if (!envolturaRef.current?.contains(e.target as Node)) setAbierto(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierto])

  const activo = periodos.find(p => p.id === valor)

  return (
    <div ref={envolturaRef} className="relative w-fit shrink-0">
      <button
        type="button"
        onClick={() => setAbierto(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className="flex h-10 items-center gap-2 rounded-[10px] border border-outline-variant bg-surface px-3.5 text-sm leading-5 text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        <CalendarRange size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
        <span className="font-medium">
          {singular}: <span className="font-semibold">{activo ? activo.numero : 'Vigente'}</span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${
            abierto ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        role="listbox"
        aria-label={singular}
        className={`absolute left-0 top-12 z-30 min-w-[200px] origin-top-left overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-lg transition-[opacity,transform] duration-150 ease-out ${
          abierto ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        <ul className="flex flex-col p-1">
          {periodos.map(p => {
            const elegido = p.id === valor
            return (
              <li key={p.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={elegido}
                  tabIndex={abierto ? undefined : -1}
                  onClick={() => {
                    onCambio(p.id)
                    setAbierto(false)
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm leading-5 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
                    elegido ? 'font-semibold text-on-surface' : 'font-normal text-on-surface-variant'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{nombrar(p.numero)}</span>
                  {elegido && (
                    <Check size={16} strokeWidth={2.25} className="shrink-0 text-on-surface" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
