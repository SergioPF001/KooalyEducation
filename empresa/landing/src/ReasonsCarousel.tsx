import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'

const reasons = [
  {
    category: 'APRENDIZAJE',
    title: 'Cada alumno, más cerca de aprender',
    description: 'Clases, materiales y tareas en un solo lugar para que cada estudiante sepa cómo seguir avanzando.',
    image: '/reasons/aprendizaje-foto.webp',
    imageAlt: 'Docente ayuda a dos estudiantes que trabajan con computadoras en el aula',
    imagePosition: '50% center',
  },
  {
    category: 'DOCENTES',
    title: 'Más tiempo para enseñar',
    description: 'Organiza actividades, comparte recursos y acompaña el progreso de tu clase desde un mismo espacio.',
    image: '/reasons/docentes-foto.webp',
    imageAlt: 'Docente trabaja con su computadora portátil mientras un alumno escribe en clase',
    imagePosition: '20% center',
  },
  {
    category: 'FAMILIAS',
    title: 'Familias que pueden acompañar',
    description: 'Horarios, notas y mensajes mantienen a las familias conectadas con la vida escolar de sus hijos.',
    image: '/reasons/familias-foto.webp',
    imageAlt: 'Madre acompaña a su hija mientras estudia con una computadora portátil en casa',
    imagePosition: '50% center',
  },
  {
    category: 'SEGUIMIENTO',
    title: 'El progreso se hace visible',
    description: 'Consulta resultados y avances para tomar decisiones oportunas y acompañar mejor a cada alumno.',
    image: '/reasons/seguimiento-foto.webp',
    imageAlt: 'Equipo revisa gráficos, informes y resultados en una mesa de trabajo',
    imagePosition: '50% 55%',
  },
  {
    category: 'ACCESO MÓVIL',
    title: 'El colegio va contigo',
    description: 'La comunidad puede seguir sus cursos y novedades desde la web o el celular, esté donde esté.',
    image: '/reasons/movil-foto.webp',
    imageAlt: 'Estudiante con mochila consulta su teléfono al aire libre junto al campus',
    imagePosition: '60% center',
  },
]

// Las copias mantienen ambos bordes cubiertos mientras se recorre el carrusel.
const middleStart = reasons.length * 2
const cards = Array.from({ length: reasons.length * 5 }, (_, slot) => reasons[slot % reasons.length])
const reasonIndex = (slot: number) => ((slot % reasons.length) + reasons.length) % reasons.length

export default function ReasonsCarousel() {
  const [activeIndex, setActiveIndex] = useState(1)
  const trackRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([])
  const navigationRef = useRef<{ move: (step: number) => void; select: (slot: number) => void } | null>(null)

  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return

    let selectedSlot = middleStart + 1
    let frame = 0
    let resizeFrame = 0
    let unlockTimer = 0
    let scrollTimer = 0
    let isMoving = false
    let isResizing = false
    const targetLeft = () => {
      const card = cardRefs.current[selectedSlot]
      return card ? card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2 : track.scrollLeft
    }

    const interrupt = () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(resizeFrame)
      window.clearTimeout(unlockTimer)
      isMoving = false
      isResizing = false
    }

    const rebase = (slot: number) => {
      const canonical = middleStart + reasonIndex(slot)
      const from = cardRefs.current[slot]
      const to = cardRefs.current[canonical]
      // Cada copia tiene la misma geometría: este cambio no altera la imagen visible.
      if (from && to && slot !== canonical) track.scrollLeft += to.offsetLeft - from.offsetLeft
      selectedSlot = canonical
      if (from && to && from !== to && document.activeElement === from) to.focus({ preventScroll: true })
      return canonical
    }

    const center = (slot: number) => {
      interrupt()
      selectedSlot = slot
      setActiveIndex(reasonIndex(slot))
      isMoving = true
      const startLeft = track.scrollLeft
      const startTime = performance.now()
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const finish = () => {
        track.scrollLeft = targetLeft()
        rebase(selectedSlot)
        unlockTimer = window.setTimeout(() => { isMoving = false }, 80)
      }
      if (reducedMotion) {
        // Espera al cambio de tamaño de la tarjeta después de actualizar su selección.
        frame = requestAnimationFrame(finish)
        return
      }
      const animate = (now: number) => {
        const progress = Math.min((now - startTime) / 460, 1)
        const eased = 1 - (1 - progress) ** 3
        // La tarjeta cambia de ancho durante la transición: seguimos su centro real.
        track.scrollLeft = startLeft + (targetLeft() - startLeft) * eased
        if (progress < 1) frame = requestAnimationFrame(animate)
        else finish()
      }
      frame = requestAnimationFrame(animate)
    }

    navigationRef.current = {
      move: step => {
        // Se recentra la copia antes de cada clic, incluso durante clics rápidos.
        const current = rebase(selectedSlot)
        center(current + step)
      },
      select: slot => {
        const previous = selectedSlot
        const current = rebase(previous)
        center(slot + current - previous)
      },
    }

    const selectNearestCard = () => {
      if (isMoving || isResizing) return
      const viewportCenter = track.scrollLeft + track.clientWidth / 2
      let nearestSlot = selectedSlot
      let nearestDistance = Number.POSITIVE_INFINITY
      cardRefs.current.forEach((card, slot) => {
        if (!card) return
        const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - viewportCenter)
        if (distance < nearestDistance) {
          nearestDistance = distance
          nearestSlot = slot
        }
      })
      if (nearestSlot === selectedSlot && nearestDistance < 1) return
      center(rebase(nearestSlot))
    }
    const onScroll = () => {
      window.clearTimeout(scrollTimer)
      // Respaldo para navegadores que aún no emiten scrollend.
      scrollTimer = window.setTimeout(selectNearestCard, 180)
    }

    const observer = new ResizeObserver(() => {
      if (isMoving) return
      interrupt()
      isResizing = true
      const started = performance.now()
      const follow = (now: number) => {
        track.scrollLeft = targetLeft()
        if (now - started < 560) resizeFrame = requestAnimationFrame(follow)
        else unlockTimer = window.setTimeout(() => { isResizing = false }, 80)
      }
      resizeFrame = requestAnimationFrame(follow)
    })

    track.scrollLeft = targetLeft()
    observer.observe(track)
    track.addEventListener('pointerdown', interrupt, { passive: true })
    track.addEventListener('wheel', interrupt, { passive: true })
    track.addEventListener('scroll', onScroll, { passive: true })
    track.addEventListener('scrollend', selectNearestCard)
    return () => {
      interrupt()
      window.clearTimeout(scrollTimer)
      observer.disconnect()
      navigationRef.current = null
      track.removeEventListener('pointerdown', interrupt)
      track.removeEventListener('wheel', interrupt)
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('scrollend', selectNearestCard)
    }
  }, [])

  return (
    <section className="reasons-section" aria-labelledby="reasons-heading">
      <div className="reasons-heading">
        <h2 id="reasons-heading">Hecho para colegios que buscan llegar a sus alumnos.</h2>
        <div className="reasons-controls" aria-label="Navegar por los motivos">
          <button type="button" onClick={() => navigationRef.current?.move(-1)} aria-label="Ver motivo anterior"><ArrowLeft size={19} strokeWidth={1.7} /></button>
          <button type="button" onClick={() => navigationRef.current?.move(1)} aria-label="Ver motivo siguiente"><ArrowRight size={19} strokeWidth={1.7} /></button>
        </div>
      </div>
      <div className="reasons-track" ref={trackRef} aria-label="Razones para elegir Kooaly">
        {cards.map((reason, slot) => (
          <button
            className={`reasons-card${reasonIndex(slot) === activeIndex ? ' is-active' : ''}`}
            key={`${reason.category}-${slot}`}
            type="button"
            ref={element => { cardRefs.current[slot] = element }}
            onClick={() => navigationRef.current?.select(slot)}
            tabIndex={slot >= middleStart && slot < middleStart + reasons.length ? 0 : -1}
            aria-hidden={slot < middleStart || slot >= middleStart + reasons.length || undefined}
            aria-pressed={reasonIndex(slot) === activeIndex}
            aria-label={`${reason.category}: ${reason.title}. ${reason.description}`}
          >
            <img src={reason.image} alt={reason.imageAlt} style={{ objectPosition: reason.imagePosition }} loading="lazy" decoding="async" />
            <span className="reasons-card-shade" aria-hidden="true" />
            <span className="reasons-card-content" aria-hidden="true">
              <span className="reasons-card-description">{reason.description}</span>
              <span className="reasons-card-title">{reason.title}</span>
              <span className="reasons-card-category">{reason.category}</span>
            </span>
          </button>
        ))}
      </div>
      <span className="reasons-announcement" aria-live="polite">{activeIndex + 1} de {reasons.length}: {reasons[activeIndex].title}</span>
    </section>
  )
}
