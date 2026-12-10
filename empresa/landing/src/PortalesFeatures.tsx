import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react'
import './portales-features.css'

const features = [
  {
    title: 'Entrega de tareas de los alumnos',
    description: 'Tus alumnos presentan sus actividades desde el portal y pueden seguir cada entrega.',
    detail: 'Archivos, instrucciones y fechas de entrega reunidos en un mismo espacio para que nada quede pendiente.',
    image: '/portales-feature-entrega.webp',
    tone: 'light',
  },
  {
    title: 'Diseño moderno y atractivo',
    description: 'Una experiencia clara que se adapta al celular y a la web de toda tu comunidad.',
    detail: 'Cada pantalla está pensada para que estudiantes, docentes y familias encuentren lo que necesitan con facilidad.',
    image: '/portales-feature-diseno.webp',
    tone: 'light',
  },
  {
    title: 'Tus docentes programan tareas y exámenes',
    description: 'Organiza actividades y evaluaciones con fechas visibles para toda la clase.',
    detail: 'El calendario ayuda a los docentes a planificar y a los alumnos a prepararse con tiempo.',
    image: '/portales-feature-docentes.webp',
    tone: 'dark',
  },
  {
    title: 'Utiliza Nexa AI para ayudarte en el portal',
    description: 'Pregunta por tus cursos y tareas y recibe ayuda justo cuando la necesitas.',
    detail: 'Nexa acompaña a los alumnos dentro del portal para resolver dudas y orientarlos en su aprendizaje.',
    image: '/portales-feature-nexa.webp',
    tone: 'dark',
  },
] as const

export default function PortalesFeatures() {
  const trackRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [canScroll, setCanScroll] = useState({ previous: false, next: true })

  function updateControls() {
    const track = trackRef.current
    if (!track) return
    const previous = track.scrollLeft > 2
    const next = track.scrollLeft < track.scrollWidth - track.clientWidth - 2
    setCanScroll(current => current.previous === previous && current.next === next ? current : { previous, next })
  }

  function move(direction: -1 | 1) {
    const track = trackRef.current
    if (!track) return
    const cards = track.querySelectorAll<HTMLElement>('.portals-feature-card')
    if (cards.length < 2) return

    const step = cards[1].offsetLeft - cards[0].offsetLeft
    const current = Math.round(track.scrollLeft / step)
    const target = Math.max(0, Math.min(cards.length - 1, current + direction))
    track.scrollTo({
      left: target * step,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  return <section className="portals-features" aria-labelledby="portals-features-title">
    <div className="portals-features-heading">
      <h2 id="portals-features-title">Una plataforma para enseñar y aprender en un solo lugar.</h2>
      <div className="portals-features-controls" aria-label="Navegar por las funciones">
        <button type="button" onClick={() => move(-1)} aria-label="Ver funciones anteriores" disabled={!canScroll.previous}><ArrowLeft size={22} strokeWidth={1.7} /></button>
        <button type="button" onClick={() => move(1)} aria-label="Ver funciones siguientes" disabled={!canScroll.next}><ArrowRight size={22} strokeWidth={1.7} /></button>
      </div>
    </div>
    <div className="portals-features-track" ref={trackRef} onScroll={updateControls} aria-label="Funciones de los portales de Kooaly">
      {features.map((feature, index) => <article className={`portals-feature-card portals-feature-card--${feature.tone}`} key={feature.title}>
        <img className="portals-feature-art" src={feature.image} alt="" loading="lazy" decoding="async" />
        <div className="portals-feature-copy">
          <h3>{feature.title}</h3>
          <p>{feature.description}</p>
        </div>
        <div className={`portals-feature-detail${expanded === index ? ' is-open' : ''}`} aria-hidden={expanded !== index}>
          <p>{feature.detail}</p>
        </div>
        <button
          className="portals-feature-more"
          type="button"
          aria-label={`${expanded === index ? 'Cerrar' : 'Más información sobre'} ${feature.title}`}
          aria-expanded={expanded === index}
          onClick={() => setExpanded(expanded === index ? null : index)}
        >
          <Plus size={24} strokeWidth={1.7} />
        </button>
      </article>)}
    </div>
  </section>
}
