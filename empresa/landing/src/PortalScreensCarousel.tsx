import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import './portal-alumnos-carousel.css'

export interface PortalScreen {
  image: string
  title: string
  description: string
}

interface Props {
  id: string
  portal: 'alumnos' | 'docentes' | 'padres' | 'administracion'
  title: string[]
  description: string
  screens: PortalScreen[]
  reversed?: boolean
}


export default function PortalScreensCarousel({ id, portal, title, description, screens, reversed = false }: Props) {
  const portalName = portal === 'administracion' ? 'administración' : portal
  const trackRef = useRef<HTMLDivElement>(null)
  const [controls, setControls] = useState({ previous: false, next: true })

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const update = () => {
      const previous = track.scrollLeft > 2
      const next = track.scrollLeft < track.scrollWidth - track.clientWidth - 2
      setControls(current => current.previous === previous && current.next === next ? current : { previous, next })
    }
    update()
    track.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(track)
    return () => { track.removeEventListener('scroll', update); observer.disconnect() }
  }, [])

  function move(direction: -1 | 1) {
    const track = trackRef.current
    if (!track) return
    const cards = track.querySelectorAll<HTMLElement>('.students-carousel-card')
    if (cards.length < 2) return
    const step = cards[1].offsetLeft - cards[0].offsetLeft
    track.scrollBy({ left: step * direction, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  return (
    <section className={`students-carousel${reversed ? ' students-carousel--reversed' : ''}`} aria-labelledby={`${id}-title`} aria-roledescription="carrusel">
      <div className="students-carousel-intro">
        <h2 id={`${id}-title`}>{title.map(line => <span key={line}>{line}{' '}</span>)}</h2>
        <p>{description}</p>
        <div className="students-carousel-controls" aria-label={`Explorar el portal de ${portalName}`}>
          <button type="button" aria-label={`Ver pantallas anteriores de ${portalName}`} aria-controls={`${id}-track`} onClick={() => move(-1)} disabled={!controls.previous}><ArrowLeft size={24} strokeWidth={1.5} /></button>
          <button type="button" aria-label={`Ver pantallas siguientes de ${portalName}`} aria-controls={`${id}-track`} onClick={() => move(1)} disabled={!controls.next}><ArrowRight size={24} strokeWidth={1.5} /></button>
        </div>
      </div>
      <div className="students-carousel-track" id={`${id}-track`} ref={trackRef} tabIndex={0} role="region" aria-label={`Pantallas del portal de ${portalName}`} onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1) }
      }}>
        {screens.map((screen, index) => (
          <figure className="students-carousel-card" key={screen.image} role="group" aria-roledescription="diapositiva" aria-label={`${index + 1} de ${screens.length}: ${screen.title}`}>
            <div className="students-carousel-image">
              <img src={`/portal-${portal}/${screen.image}.png?v=20261214-tareas-nivel`} alt={`Captura del portal de ${portalName}: ${screen.title}`} loading="lazy" decoding="async" draggable={false} />
            </div>
            <figcaption><strong>{screen.title}</strong>{' '}{screen.description}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
