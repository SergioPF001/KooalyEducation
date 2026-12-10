import { useRef, useState, type ReactNode } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'
import { PanelFlotante } from './PanelFlotante'

/* ────────────────────────────────────────────────────────────
   Selector de mes propio, en lugar del `input type="month"` —que
   Firefox ni siquiera tiene y en los demás navegadores sale con el
   aspecto del sistema—.

   Es el hermano de `SelectorFecha` y se ve igual: la misma
   cabecera con flechas, las mismas celdas y el mismo pie. El año
   se cambia con las flechas y el mes se elige en una grilla de
   doce. El valor viaja como `YYYY-MM`, igual que el input nativo.
   ──────────────────────────────────────────────────────────── */

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** El campo de siempre de los formularios, como el de `SelectorFecha`. */
const CAMPO_BASE =
  'flex h-11 w-full min-w-0 items-center justify-between gap-2.5 rounded-[7px] border border-outline-variant bg-surface px-4 text-left text-xs font-medium tabular-nums outline-none transition-colors hover:bg-surface-container-low focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60'

/** «Septiembre de 2026». */
export function mesLegible(texto: string): string {
  if (!texto) return ''
  const [a, m = 0] = texto.split('-').map(Number)
  const nombre = MESES[m - 1]
  if (!nombre) return texto
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} de ${a}`
}

export function SelectorMes({
  valor,
  onCambio,
  min,
  max,
  etiqueta,
  placeholder = 'Elegir mes',
  disabled = false,
  className,
  contenidoBoton,
}: {
  /** `YYYY-MM`, o vacío. */
  valor: string
  onCambio: (valor: string) => void
  min?: string
  max?: string
  /** Lo que lee un lector de pantalla: «Vigente desde». */
  etiqueta: string
  placeholder?: string
  disabled?: boolean
  /** Reemplaza el aspecto del campo; el desplegable no cambia. */
  className?: string
  /** Lo que se pinta dentro del campo en lugar del mes. */
  contenidoBoton?: ReactNode
}) {
  const boton = useRef<HTMLButtonElement>(null)
  const [abierto, setAbierto] = useState(false)
  const anioBase = valor ? Number(valor.slice(0, 4)) : new Date().getFullYear()
  const [anio, setAnio] = useState(anioBase)

  const alternar = () => {
    if (!abierto) setAnio(anioBase)
    setAbierto(a => !a)
  }

  const elegir = (texto: string) => {
    onCambio(texto)
    setAbierto(false)
    boton.current?.focus()
  }

  const esteMes = new Date().toISOString().slice(0, 7)
  const flecha =
    'flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary'
  const pie =
    'rounded-lg px-2.5 py-1.5 text-xs font-semibold text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary'

  return (
    <>
      <button
        ref={boton}
        type="button"
        disabled={disabled}
        onClick={alternar}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={etiqueta}
        className={`${className ?? CAMPO_BASE} ${abierto ? 'border-primary' : ''}`}
      >
        {contenidoBoton ?? (
          <>
            <span className={`min-w-0 flex-1 truncate ${valor ? 'text-on-surface' : 'text-on-surface-variant'}`}>
              {valor ? mesLegible(valor) : placeholder}
            </span>
            <CalendarRange size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
          </>
        )}
      </button>

      <PanelFlotante
        abierto={abierto}
        ancla={boton}
        onCerrar={() => setAbierto(false)}
        ancho={264}
        etiqueta={etiqueta}
      >
        <div className="p-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button type="button" onClick={() => setAnio(a => a - 1)} aria-label="Año anterior" className={flecha}>
              <ChevronLeft size={16} strokeWidth={1.75} />
            </button>
            <span className="text-[13px] font-semibold tabular-nums text-on-surface">{anio}</span>
            <button type="button" onClick={() => setAnio(a => a + 1)} aria-label="Año siguiente" className={flecha}>
              <ChevronRight size={16} strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {CORTOS.map((nombre, i) => {
              const texto = `${anio}-${String(i + 1).padStart(2, '0')}`
              const activo = texto === valor
              const esEste = texto === esteMes
              const bloqueado = (min !== undefined && texto < min) || (max !== undefined && texto > max)
              return (
                <button
                  key={nombre}
                  type="button"
                  disabled={bloqueado}
                  aria-label={mesLegible(texto)}
                  aria-pressed={activo}
                  onClick={() => elegir(texto)}
                  className={`flex h-9 items-center justify-center rounded-lg text-[13px] font-medium capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-35 ${
                    activo
                      ? 'bg-action font-semibold text-on-action'
                      : esEste
                        ? 'bg-primary-container font-semibold text-primary'
                        : 'text-on-surface enabled:hover:bg-surface-container'
                  }`}
                >
                  {nombre}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center gap-1 border-t border-outline-variant pt-2.5">
            <button type="button" onClick={() => elegir('')} className={pie}>
              Quitar
            </button>
            <button
              type="button"
              onClick={() => {
                const dentro = (min === undefined || esteMes >= min) && (max === undefined || esteMes <= max)
                if (dentro) elegir(esteMes)
              }}
              className={pie}
            >
              Este mes
            </button>
          </div>
        </div>
      </PanelFlotante>
    </>
  )
}
