import icono from './nexa-icono.webp?url'
import iconoQuieto from './nexa-icono-quieto.webp?url'
import grande from './nexa.webp?url'
import grandeQuieto from './nexa-quieto.webp?url'

/**
 * El orbe animado de Nexa. Quien pide menos movimiento ve un cuadro quieto.
 * Los ojos son huecos: toman el color de lo que hay detrás, como en el
 * anuncio. El tamaño y la forma de mostrarse (`block`, `inline-block`) los
 * pone quien lo usa, en `className`: los lleva el `picture`, porque con
 * `display: contents` el `source` quedaba como un hueco más dentro de un flex.
 */
export function OrbeNexa({
  grande: esGrande = false,
  className = 'block',
}: {
  grande?: boolean
  className?: string
}) {
  return (
    <picture className={className}>
      <source
        media="(prefers-reduced-motion: reduce)"
        srcSet={esGrande ? grandeQuieto : iconoQuieto}
      />
      <img src={esGrande ? grande : icono} alt="" draggable={false} className="h-full w-full" />
    </picture>
  )
}
