import { useEffect, useState } from 'react'
import type { SeccionForm } from './formulario'

/**
 * Marca en el índice del formulario la sección que está cruzando el centro de
 * la pantalla. Devuelve el id de la que manda en ese momento.
 */
export function useSeccionActiva(secciones: SeccionForm[]) {
  const [activa, setActiva] = useState(secciones[0].id)

  useEffect(() => {
    const observador = new IntersectionObserver(
      entradas => {
        const visible = entradas
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible) setActiva(visible.target.id)
      },
      { rootMargin: '-20% 0px -60% 0px' }
    )

    secciones.forEach(s => {
      const el = document.getElementById(s.id)
      if (el) observador.observe(el)
    })
    return () => observador.disconnect()
  }, [secciones])

  return activa
}
