import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'

export type OpcionSelect = {
  valor: string
  etiqueta: string
  /** Color del punto que precede a la opción, si corresponde. */
  punto?: string
}

type Props = {
  valor: string
  opciones: OpcionSelect[]
  onCambio: (valor: string) => void
  icono?: LucideIcon
  etiqueta: string
  /** Alto reducido, para fichas y paneles densos. */
  compacto?: boolean
  /** No se puede cambiar ahora; quien lo usa explica por qué al lado. */
  deshabilitado?: boolean
}

/**
 * Desplegable propio: el `select` nativo no respeta el tema y su panel queda
 * ilegible en oscuro. Este usa las superficies del portal y anima la entrada
 * y la salida del panel.
 */
/** Alto máximo del panel; también es el tope de la lista al medir el hueco. */
const ALTO_PANEL = 200

export default function SelectMenu({
  valor,
  opciones,
  onCambio,
  icono: Icono,
  etiqueta,
  compacto = false,
  deshabilitado = false,
}: Props) {
  const [abierto, setAbierto] = useState(false)
  /** El panel se abre hacia arriba cuando abajo no le queda sitio. */
  const [arriba, setArriba] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const elegida = opciones.find(o => o.valor === valor)

  /**
   * Al abrir se mira cuánto hueco queda debajo del botón. Dentro de una
   * ventana pegada al borde inferior —la de becas o la de conceptos— el panel
   * caería fuera de la pantalla, así que sube.
   */
  function alternar() {
    if (!abierto) {
      const caja = boton.current?.getBoundingClientRect()
      const alto = Math.min(ALTO_PANEL, opciones.length * 36 + 8)
      if (caja) setArriba(caja.bottom + alto + 12 > window.innerHeight)
    }
    setAbierto(v => !v)
  }

  useEffect(() => {
    if (!abierto) return

    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false)
    }
    // En captura y cortando la propagación, para que Escape cierre el
    // desplegable sin cerrar también la ventana que lo contiene.
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setAbierto(false)
    }

    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla, true)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla, true)
    }
  }, [abierto])

  return (
    <div ref={ref} className="relative w-full">
      <button
        ref={boton}
        type="button"
        onClick={alternar}
        disabled={deshabilitado}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-label={etiqueta}
        className={`flex w-full items-center rounded-[7px] border bg-surface text-left transition-colors ${
          compacto ? 'h-[30px] gap-2 px-3' : 'h-11 gap-2.5 px-4'
        } ${abierto ? 'border-primary' : 'border-outline-variant hover:bg-surface-container-low'} ${
          deshabilitado ? 'cursor-not-allowed opacity-55 hover:bg-surface' : ''
        }`}
      >
        {Icono ? (
          <Icono
            size={compacto ? 13 : 15}
            strokeWidth={1.75}
            className="shrink-0 text-on-surface-variant"
          />
        ) : (
          <span
            className={`shrink-0 rounded-full ${compacto ? 'h-2 w-2' : 'h-2.5 w-2.5'}`}
            style={{ backgroundColor: elegida?.punto ?? 'transparent' }}
          />
        )}

        <span
          className={`min-w-0 flex-1 truncate font-medium text-on-surface ${
            compacto ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {elegida?.etiqueta ?? etiqueta}
        </span>

        <ChevronDown
          size={compacto ? 13 : 14}
          strokeWidth={1.75}
          className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${
            abierto ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Panel — siempre montado para poder animar también la salida */}
      <div
        role="listbox"
        aria-label={etiqueta}
        className={`absolute inset-x-0 z-50 max-h-[200px] overflow-y-auto rounded-2xl border border-outline-variant bg-surface p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-200 ease-out ${
          arriba ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top'
        } ${
          abierto
            ? 'translate-y-0 scale-100 opacity-100'
            : `pointer-events-none scale-[0.98] opacity-0 ${arriba ? 'translate-y-1.5' : '-translate-y-1.5'}`
        }`}
      >
        {opciones.map(opcion => {
          const activa = opcion.valor === valor
          return (
            <button
              key={opcion.valor}
              type="button"
              role="option"
              aria-selected={activa}
              onClick={() => {
                onCambio(opcion.valor)
                setAbierto(false)
              }}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                activa
                  ? 'bg-surface-container font-medium text-on-surface'
                  : 'text-on-surface hover:bg-surface-container-low'
              }`}
            >
              {opcion.punto && (
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: opcion.punto }}
                />
              )}
              <span className="min-w-0 flex-1 truncate">{opcion.etiqueta}</span>
              {activa && <Check size={14} strokeWidth={2} className="shrink-0 text-primary" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
