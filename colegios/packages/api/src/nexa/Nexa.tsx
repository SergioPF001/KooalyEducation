import { OrbeNexa } from './OrbeNexa'
import { alternarNexa, useNexa } from './estado'

/* ────────────────────────────────────────────────────────────
   Nexa: la asistente del portal, la del orbe azul del anuncio.
   Resuelve preguntas y enseña a usar el portal. Tiene su sección
   después de las opciones del rail de los cuatro portales;
   pulsarla despliega el
   chat al lado del rail (`PanelNexa`, que cada rail monta junto
   a sí).
   ──────────────────────────────────────────────────────────── */

/** La misma curva y duración que el resto del rail. */
const EASE = 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'

/**
 * La última sección del rail. Expandido: el orbe, el nombre y para qué sirve;
 * contraído, solo el orbe en su cuadro. Con el chat abierto lleva el mismo
 * gris que la opción elegida del rail, y al pasar, el del hover.
 */
export function SeccionNexa({ expandido }: { expandido: boolean }) {
  const { abierto } = useNexa()

  return (
    <div className={`portal-sidebar-agents shrink-0 pb-2 transition-all ${EASE} ${expandido ? 'px-3' : 'px-0'}`}>
      {/* El rótulo, como el de las secciones fijas: contraído queda la línea corta. */}
      <div
        className={`flex w-full items-center transition-all ${EASE} ${
          expandido ? 'gap-3 px-3 pb-1.5 pt-2' : 'justify-center gap-0 py-2.5'
        }`}
      >
        <span
          className={`portal-sidebar-section-label overflow-hidden whitespace-nowrap text-[10px] font-semibold uppercase leading-[15px] tracking-wider text-on-surface-variant transition-[max-width,opacity] ${EASE} ${
            expandido ? 'max-w-[140px] opacity-100' : 'max-w-0 opacity-0'
          }`}
        >
          Tu Nexa
        </span>
        <div className={`h-px bg-outline-variant ${expandido ? 'flex-1' : 'w-9'}`} />
      </div>

      <div className={`flex ${expandido ? '' : 'justify-center'}`}>
        <button
          type="button"
          onClick={alternarNexa}
          title={expandido ? undefined : 'Nexa'}
          aria-label="Nexa"
          aria-expanded={abierto}
          className={`portal-sidebar-assistant group flex shrink-0 items-center rounded-[12px] text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
            expandido ? 'w-full gap-3 px-2 py-1.5' : 'h-10 w-10 justify-center gap-0'
          } ${abierto ? 'bg-outline-variant' : 'hover:bg-surface-container'}`}
        >
          <OrbeNexa
            className={`block shrink-0 transition-[width,height] ${EASE} ${
              expandido ? 'h-[38px] w-[38px]' : 'h-[34px] w-[34px]'
            }`}
          />
          <span
            className={`flex min-w-0 flex-col overflow-hidden transition-[max-width,opacity] ${EASE} ${
              expandido ? 'max-w-[170px] opacity-100' : 'max-w-0 opacity-0'
            }`}
          >
            <span className="truncate text-[13px] font-semibold leading-5 text-on-surface">Nexa</span>
            <span className="truncate whitespace-nowrap text-[11px] leading-4 text-on-surface-variant">
              Dudas y guía del portal
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}
