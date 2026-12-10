import { useRef, useState } from 'react'
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import { PanelFlotante } from './PanelFlotante'

export interface OpcionMenu {
  valor: string
  etiqueta: string
}

/**
 * Menú de opciones propio, en lugar del `select` nativo: un botón compacto
 * —el de las barras de filtros— y el panel de siempre, con la opción elegida
 * marcada. La opción de valor vacío es «sin filtro»: el botón muestra el
 * rótulo y no la opción.
 */
export function MenuOpciones({
  valor,
  opciones,
  onCambio,
  etiqueta,
  rotulo,
  icono: Icono,
  claseBoton,
  anchoPanel = 200,
}: {
  valor: string
  opciones: OpcionMenu[]
  onCambio: (valor: string) => void
  /** Para lectores de pantalla: qué se filtra. */
  etiqueta: string
  /** Lo que dice el botón mientras no hay nada elegido. */
  rotulo: string
  icono?: LucideIcon
  claseBoton?: string
  anchoPanel?: number
}) {
  const boton = useRef<HTMLButtonElement>(null)
  const [abierto, setAbierto] = useState(false)
  const elegida = opciones.find(o => o.valor === valor && o.valor !== '')

  return (
    <>
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto(a => !a)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-label={`${etiqueta}: ${elegida?.etiqueta ?? 'sin filtro'}`}
        className={
          claseBoton ??
          `flex h-[34px] items-center gap-2 rounded-[7px] border bg-surface px-3 text-xs font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:border-primary ${
            abierto || elegida ? 'border-primary' : 'border-outline-variant'
          }`
        }
      >
        {Icono && <Icono size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />}
        <span className={elegida ? 'text-primary' : ''}>{elegida?.etiqueta ?? rotulo}</span>
        <ChevronDown
          size={13}
          strokeWidth={1.75}
          className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`}
        />
      </button>

      <PanelFlotante
        abierto={abierto}
        ancla={boton}
        onCerrar={() => setAbierto(false)}
        ancho={anchoPanel}
        etiqueta={etiqueta}
        rol="listbox"
      >
        {opciones.map(opcion => {
          const activa = opcion.valor === valor
          return (
            <button
              key={opcion.valor || 'todas'}
              type="button"
              role="option"
              aria-selected={activa}
              onClick={() => {
                onCambio(opcion.valor)
                setAbierto(false)
                boton.current?.focus()
              }}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                activa
                  ? 'bg-surface-container font-medium text-on-surface'
                  : 'text-on-surface hover:bg-surface-container-low'
              }`}
            >
              <span className="min-w-0 flex-1 truncate">{opcion.etiqueta}</span>
              {activa && <Check size={14} strokeWidth={2} className="shrink-0 text-primary" />}
            </button>
          )
        })}
      </PanelFlotante>
    </>
  )
}
