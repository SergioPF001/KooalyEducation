import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/* ────────────────────────────────────────────────────────────
   El panel de los desplegables propios: calendarios, meses y
   menús de filtro.

   Se dibuja en un portal sobre `body`, con posición fija bajo su
   botón. Así no lo recorta la tarjeta o la ventana que lo
   contiene —un calendario dentro de la ventana de becas, que
   tiene su propio scroll—. Si abajo no hay sitio, se abre hacia
   arriba; sigue al botón si se hace scroll, y se cierra con
   Escape o con un clic afuera.

   Tiene el mismo aspecto que el panel de `SelectMenu` del panel
   de administración: superficie del tema, borde, esquinas de 16
   px y la misma animación de entrada y salida.
   ──────────────────────────────────────────────────────────── */

const SEPARACION = 6
const MARGEN_PANTALLA = 8

export function PanelFlotante({
  abierto,
  ancla,
  onCerrar,
  ancho,
  alineacion = 'inicio',
  etiqueta,
  rol = 'dialog',
  children,
}: {
  abierto: boolean
  /** El botón del que cuelga el panel. */
  ancla: RefObject<HTMLElement | null>
  onCerrar: () => void
  /** Ancho fijo en px; sin él, el del botón. */
  ancho?: number
  /** Si el panel se alinea al borde izquierdo o al derecho del botón. */
  alineacion?: 'inicio' | 'fin'
  etiqueta: string
  rol?: 'dialog' | 'listbox' | 'menu'
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [lugar, setLugar] = useState<{ top: number; left: number; width: number; arriba: boolean }>()
  /* Montado mientras se anima la salida; después se desmonta del todo. */
  const [montado, setMontado] = useState(abierto)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (abierto) {
      setMontado(true)
      const cuadro = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(cuadro)
    }
    setVisible(false)
    const fin = setTimeout(() => setMontado(false), 200)
    return () => clearTimeout(fin)
  }, [abierto])

  /* Dónde va: debajo del botón, o arriba si abajo no entra. */
  useLayoutEffect(() => {
    if (!montado) return
    const ubicar = () => {
      const caja = ancla.current?.getBoundingClientRect()
      if (!caja) return
      const w = ancho ?? caja.width
      const alto = panel.current?.offsetHeight ?? 300
      const arriba =
        caja.bottom + SEPARACION + alto > window.innerHeight - MARGEN_PANTALLA &&
        caja.top - SEPARACION - alto > MARGEN_PANTALLA
      let left = alineacion === 'fin' ? caja.right - w : caja.left
      left = Math.max(MARGEN_PANTALLA, Math.min(left, window.innerWidth - w - MARGEN_PANTALLA))
      setLugar({
        top: arriba ? caja.top - SEPARACION - alto : caja.bottom + SEPARACION,
        left,
        width: w,
        arriba,
      })
    }
    ubicar()
    /* En captura: cualquier contenedor con scroll mueve al botón. Y si el
       panel cambia de alto —el calendario pasa a la vista de años—, se
       vuelve a ubicar. */
    window.addEventListener('scroll', ubicar, true)
    window.addEventListener('resize', ubicar)
    const medida = new ResizeObserver(ubicar)
    if (panel.current) medida.observe(panel.current)
    return () => {
      window.removeEventListener('scroll', ubicar, true)
      window.removeEventListener('resize', ubicar)
      medida.disconnect()
    }
  }, [montado, ancla, ancho, alineacion])

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      const objetivo = e.target as Node
      if (panel.current?.contains(objetivo) || ancla.current?.contains(objetivo)) return
      onCerrar()
    }
    /* En captura y cortando la propagación: Escape cierra el panel sin cerrar
       también la ventana que lo contiene. */
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onCerrar()
      ancla.current?.focus()
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla, true)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla, true)
    }
  }, [abierto, ancla, onCerrar])

  if (!montado) return null

  return createPortal(
    <div
      ref={panel}
      role={rol}
      aria-label={etiqueta}
      style={{
        position: 'fixed',
        top: lugar?.top ?? -9999,
        left: lugar?.left ?? -9999,
        width: lugar?.width,
      }}
      className={`z-[100] rounded-2xl border border-outline-variant bg-surface p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-200 ease-out ${
        lugar?.arriba ? 'origin-bottom' : 'origin-top'
      } ${
        visible && lugar
          ? 'translate-y-0 scale-100 opacity-100'
          : `pointer-events-none scale-[0.98] opacity-0 ${lugar?.arriba ? 'translate-y-1.5' : '-translate-y-1.5'}`
      }`}
    >
      {children}
    </div>,
    document.body
  )
}
