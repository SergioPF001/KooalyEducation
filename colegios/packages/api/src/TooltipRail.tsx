import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

type Globo = { texto: string; x: number; y: number }

/**
 * El globo negro con el nombre de cada icono del rail contraído.
 *
 * Se pinta fuera del rail (en `body`, con posición fija): el rail recorta lo
 * que sobresale de él, y un globo hecho con CSS dentro de cada enlace quedaba
 * cortado en el borde. Escucha al rail entero en vez de a cada icono, así sirve
 * para cualquier botón suyo sin tocarlo: toma el texto de `data-tooltip` o, si
 * no lo hay, del `title`, que guarda ahí para que el navegador no muestre
 * además su propio globo amarillo.
 */
export function TooltipRail({
  contenedor,
  activo,
}: {
  contenedor: RefObject<HTMLElement | null>
  /** Solo con el rail contraído: expandido, cada opción ya lleva su nombre. */
  activo: boolean
}) {
  const [globo, setGlobo] = useState<Globo | null>(null)

  useEffect(() => {
    const raiz = contenedor.current
    if (!raiz || !activo) return

    const objetivo = (evento: Event) =>
      (evento.target as Element | null)?.closest?.<HTMLElement>('[data-tooltip], [title]') ?? null

    const mostrar = (elemento: HTMLElement) => {
      if (!raiz.contains(elemento)) return
      if (elemento.title) {
        elemento.dataset.tooltip = elemento.title
        elemento.removeAttribute('title')
      }
      const texto = elemento.dataset.tooltip
      /* Con su menú o su panel abierto, el globo taparía lo que se abrió. */
      if (!texto || elemento.getAttribute('aria-expanded') === 'true') return
      const caja = elemento.getBoundingClientRect()
      setGlobo({ texto, x: caja.right + 10, y: caja.top + caja.height / 2 })
    }
    const ocultar = () => setGlobo(null)

    const alEntrar = (evento: PointerEvent) => {
      const elemento = objetivo(evento)
      if (elemento) mostrar(elemento)
    }
    const alSalir = (evento: PointerEvent) => {
      const elemento = objetivo(evento)
      if (elemento && !elemento.contains(evento.relatedTarget as Node | null)) ocultar()
    }
    /* Con teclado también: el foco visible muestra el nombre igual que el mouse. */
    const alEnfocar = (evento: FocusEvent) => {
      const elemento = objetivo(evento)
      if (elemento?.matches(':focus-visible')) mostrar(elemento)
    }

    raiz.addEventListener('pointerover', alEntrar)
    raiz.addEventListener('pointerout', alSalir)
    raiz.addEventListener('focusin', alEnfocar)
    raiz.addEventListener('focusout', ocultar)
    raiz.addEventListener('pointerdown', ocultar)
    raiz.addEventListener('scroll', ocultar, true)
    return () => {
      raiz.removeEventListener('pointerover', alEntrar)
      raiz.removeEventListener('pointerout', alSalir)
      raiz.removeEventListener('focusin', alEnfocar)
      raiz.removeEventListener('focusout', ocultar)
      raiz.removeEventListener('pointerdown', ocultar)
      raiz.removeEventListener('scroll', ocultar, true)
      setGlobo(null)
    }
  }, [contenedor, activo])

  if (!activo || !globo) return null
  return createPortal(
    <div key={globo.texto} role="tooltip" className="portal-tooltip" style={{ left: globo.x, top: globo.y }}>
      {globo.texto}
    </div>,
    document.body,
  )
}
