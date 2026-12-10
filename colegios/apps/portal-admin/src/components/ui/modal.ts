import { useCallback, useEffect, useState } from 'react'

/* ────────────────────────────────────────────────────────────
   Animación común de las ventanas del portal: el detalle de un
   aula, el alta de un bloque de horario y las de conceptos y
   becas.

   Solo se anima la entrada, que desacelera hasta apoyarse. El
   cierre es seco: la ventana se desmonta en el acto. Animar la
   salida obligaba a esperarla antes de desmontar y se leía a
   tirones; desaparecer de una es más limpio y más rápido.
   ──────────────────────────────────────────────────────────── */

// `transform-gpu` deja el cuadro en su propia capa: sin eso, el navegador
// vuelve a pintar el texto y la sombra en cada fotograma de la entrada.
const BASE =
  'transform-gpu transition-[opacity,transform] duration-[280ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] motion-reduce:transition-none'

/**
 * Estado y cierre de una ventana. `shown` arranca en falso y pasa a verdadero
 * en el fotograma siguiente, que es lo que dispara la entrada; `cerrar`
 * desmonta sin más.
 */
export function useModal(onCerrar: () => void, { bloquearScroll = false } = {}) {
  const [shown, setShown] = useState(false)

  const cerrar = useCallback(() => onCerrar(), [onCerrar])

  useEffect(() => {
    // El cuadro se monta oculto y entra en el fotograma siguiente: sin esto
    // el navegador no tiene un estado inicial desde el que interpolar.
    const id = requestAnimationFrame(() => setShown(true))
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar()
    }
    document.addEventListener('keydown', tecla)

    const previo = bloquearScroll ? document.body.style.overflow : null
    if (bloquearScroll) document.body.style.overflow = 'hidden'

    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('keydown', tecla)
      if (previo !== null) document.body.style.overflow = previo
    }
  }, [cerrar, bloquearScroll])

  return { shown, cerrar }
}

/**
 * Clases del cuadro. Las de esquina escalan desde su rincón —así el panel
 * parece salir del botón que lo abrió— y las centradas, desde el medio. El
 * estado apagado es el punto de partida de la entrada, no una salida.
 */
export function panelAnimado(shown: boolean, origen: 'centro' | 'esquina' = 'centro') {
  const anclaje = origen === 'esquina' ? 'origin-bottom-right' : 'origin-center'

  return shown
    ? `${BASE} ${anclaje} translate-y-0 scale-100 opacity-100`
    : `${BASE} ${anclaje} ${origen === 'esquina' ? 'translate-y-3' : 'translate-y-2'} scale-[0.97] opacity-0`
}

/** Clases del fondo oscuro de las ventanas centradas. */
export function fondoAnimado(shown: boolean) {
  return `transition-opacity duration-[280ms] ease-out motion-reduce:transition-none ${
    shown ? 'opacity-100' : 'opacity-0'
  }`
}
