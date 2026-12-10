import { useEffect, useRef, useState, type CSSProperties } from 'react'
import HeroChatPrompt from './HeroChatPrompt'

const scenes = [
  {
    image: '/contact-scenes/aula-foto.webp',
    heading: 'Hablemos del próximo paso de tu colegio.',
    position: '50% 20%',
    mobilePosition: '58% center',
  },
  {
    image: '/contact-scenes/direccion-foto.webp',
    heading: 'Pregúntanos cómo simplificar cada jornada.',
    position: '50% 20%',
    mobilePosition: '78% center',
  },
  {
    image: '/contact-scenes/biblioteca-foto.webp',
    heading: 'Conoce lo que Kooaly puede hacer por ustedes.',
    position: '50% 20%',
    mobilePosition: '65% center',
  },
] as const

export default function ContactShowcase() {
  const section = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer: number | undefined
    const start = () => {
      if (timer !== undefined) return
      timer = window.setInterval(() => setActive(current => (current + 1) % scenes.length), 6000)
    }
    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }
    if (!('IntersectionObserver' in window)) {
      start()
      return stop
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) start()
      else stop()
    }, { threshold: 0.2 })
    if (section.current) observer.observe(section.current)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [])

  return <section ref={section} className="contact-showcase" id="contacto" aria-labelledby="contact-showcase-heading">
    <div className="contact-showcase-images" aria-hidden="true">
      {scenes.map((scene, index) =>
        <img
          key={scene.image}
          src={scene.image}
          alt=""
          className={index === active ? 'is-active' : ''}
          style={{
            '--contact-image-position': scene.position,
            '--contact-image-position-mobile': scene.mobilePosition,
          } as CSSProperties}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
    <div className="contact-showcase-shade" aria-hidden="true" />
    <div className="contact-showcase-content">
      <h2 id="contact-showcase-heading"><span key={active}>{scenes[active].heading}</span></h2>
      <HeroChatPrompt id="contact-showcase-message" />
    </div>
  </section>
}
