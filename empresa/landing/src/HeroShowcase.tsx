import { useEffect, useState } from 'react'
import { Pause, Play, Wifi } from 'lucide-react'

type Vista = 'cursos' | 'horario' | 'notas' | 'perfil'
const vistas: { id: Vista; label: string }[] = [
  { id: 'cursos', label: 'Cursos' },
  { id: 'horario', label: 'Horario' },
  { id: 'notas', label: 'Notas' },
  { id: 'perfil', label: 'Perfil' },
]

/** Capturas de los componentes del producto, sin una segunda versión de su UI. */
function Pantallas({ plataforma, vista }: { plataforma: 'web' | 'mobile'; vista: Vista }) {
  return vistas.map(({ id, label }) => (
    <img
      key={id}
      className={`hero-product-capture${vista === id ? ' is-active' : ''}`}
      src={`/hero-capturas/${plataforma}-${id}.jpg`}
      alt={vista === id ? `${label} en ${plataforma === 'web' ? 'el portal web' : 'la aplicación móvil'} de Kooaly` : ''}
      aria-hidden={vista !== id}
      width={plataforma === 'web' ? 1600 : 393}
      height={plataforma === 'web' ? 900 : 766}
      fetchPriority={id === 'cursos' ? 'high' : 'auto'}
      draggable={false}
    />
  ))
}

export default function HeroShowcase() {
  const [vista, setVista] = useState<Vista>('cursos')
  const [pausado, setPausado] = useState(false)
  useEffect(() => {
    if (pausado || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setTimeout(() => {
      const siguiente = (vistas.findIndex(item => item.id === vista) + 1) % vistas.length
      setVista(vistas[siguiente].id)
    }, 6000)
    return () => window.clearTimeout(timer)
  }, [vista, pausado])

  return (
    <div className="hero-device-scene hero-real-product" aria-label="Vistas actuales del portal de alumnos y la aplicación móvil de Kooaly">
      <div className="hero-monitor">
        <span className="hero-monitor-camera" />
        <div className="hero-monitor-screen"><Pantallas plataforma="web" vista={vista} /></div>
        <div className="hero-monitor-stand" />
      </div>
      <div className="hero-iphone">
        <span className="hero-iphone-side hero-iphone-side-one" />
        <span className="hero-iphone-side hero-iphone-side-two" />
        <span className="hero-iphone-side hero-iphone-side-three" />
        <span className="hero-iphone-side hero-iphone-side-right" />
        <div className="hero-iphone-screen">
          <div className="showcase-phone-status" aria-hidden="true">
            <span>9:41</span>
            <span className="hero-iphone-island" />
            <span className="showcase-phone-indicators">
              <span className="showcase-phone-signal"><i /><i /><i /><i /></span>
              <Wifi size={12} strokeWidth={3} />
              <span className="showcase-phone-battery">72</span>
            </span>
          </div>
          <div className="hero-real-mobile-screen"><Pantallas plataforma="mobile" vista={vista} /></div>
          <span className="hero-iphone-home" />
        </div>
      </div>
      <div className="hero-scene-dots" role="group" aria-label="Cambiar vista del portal de alumnos">
        {vistas.map(v => (
          <button key={v.id} type="button" aria-label={`Mostrar ${v.label}`} aria-pressed={vista === v.id}
            title={v.label} className={vista === v.id ? 'active' : ''} onClick={() => setVista(v.id)} />
        ))}
        <button type="button" className="hero-showcase-playback" aria-label={pausado ? 'Reanudar vistas' : 'Pausar vistas'}
          onClick={() => setPausado(actual => !actual)}>
          {pausado ? <Play size={12} /> : <Pause size={12} />}
        </button>
      </div>
    </div>
  )
}
