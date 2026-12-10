import { useCallback, useEffect, useRef, useState } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion } from 'motion/react'
import { ArrowRight, Play } from 'lucide-react'

const steps = [
  { id: 'task', label: 'Entregar una tarea', title: 'Una entrega, de principio a fin', duration: 11, phases: [0, .18, .42, .65] },
  { id: 'quiz', label: 'Realizar una evaluación', title: 'Evalúate sin perder el hilo', duration: 16, phases: [0, .15, .32, .55, .74] },
  { id: 'message', label: 'Enviar mensajes', title: 'La conversación sigue cerca', duration: 10, phases: [0, .16, .43, .64] },
  { id: 'live', label: 'Unirte a la clase virtual', title: 'Tu clase en vivo, a un clic', duration: 10, phases: [0, .18, .30] },
  { id: 'material', label: 'Revisar un material', title: 'El material justo donde estudias', duration: 12, phases: [0, .20, .43, .67] },
  { id: 'nexa', label: 'Preguntarle a Nexa', title: 'Tu asistente te ayuda a dar el siguiente paso', duration: 20, phases: [0, .12, .25, .41, .58, .72, .86] },
] as const

export default function WorkflowFilm() {
  const sectionRef = useRef<HTMLElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  // Observe the actual frame. A tall section can fail a percentage threshold
  // even while its animation is clearly visible on a small screen.
  const visible = useInView(stageRef, { amount: 'some', margin: '80px 0px' })
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [phase, setPhase] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [foreground, setForeground] = useState(() => !document.hidden)
  const [ready, setReady] = useState(false)
  const [cycle, setCycle] = useState(0)
  const [width, setWidth] = useState(1320)
  const [focus, setFocus] = useState(800)
  const phaseRef = useRef(0)
  const controlsRef = useRef<ReturnType<typeof animate> | null>(null)
  const progress = useMotionValue(0)
  const step = steps[active]
  const running = visible && foreground && playing

  useEffect(() => {
    const onVisibility = () => setForeground(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const sync = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage({ type: 'kooaly:demo', step: step.id, phase, cycle, reduced: !!reduced, playing: running }, window.location.origin)
  }, [step.id, phase, cycle, reduced, running])

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return
      if (event.data?.type === 'kooaly:demo-ready') { setReady(true); sync() }
      if (event.data?.type === 'kooaly:demo-focus' && Number.isFinite(event.data.x)) setFocus(event.data.x)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [sync])
  useEffect(() => { if (ready) sync() }, [sync, ready])

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    progress.set(0)
    phaseRef.current = 0
    if (reduced || !ready) return
    const controls = animate(progress, 1, {
      duration: step.duration, ease: 'linear',
      onUpdate: value => {
        const next = step.phases.filter(threshold => value >= threshold).length - 1
        if (next !== phaseRef.current) { phaseRef.current = next; setPhase(next) }
      },
      onComplete: () => { setActive(current => (current + 1) % steps.length); setPhase(0) },
    })
    controlsRef.current = controls
    if (!running) controls.pause()
    return () => { controls.stop(); controlsRef.current = null }
    // Pausing resumes the current animation instead of restarting it.
  }, [active, cycle, progress, reduced, ready])

  useEffect(() => {
    if (running) controlsRef.current?.play()
    else controlsRef.current?.pause()
  }, [running])

  useEffect(() => {
    const timeline = timelineRef.current
    const selected = timeline?.children[active] as HTMLElement | undefined
    if (timeline && selected && timeline.scrollWidth > timeline.clientWidth) {
      timeline.scrollTo({ left: selected.offsetLeft - timeline.offsetLeft - (timeline.clientWidth - selected.clientWidth) / 2, behavior: reduced ? 'instant' : 'smooth' })
    }
  }, [active, reduced])

  const select = (index: number) => { setActive(index); setPhase(0); setCycle(value => value + 1); setPlaying(true) }
  const cropped = width < 720
  const scale = width / (cropped ? 840 : 1320)
  const pan = cropped ? -Math.max(0, Math.min(480, focus - 420)) : 0

  return <section className="workflow-section" id="como-funciona" ref={sectionRef} aria-labelledby="workflow-title">
    <div className="workflow-container">
      <div className="workflow-heading"><h2 id="workflow-title">De aprender a entregar,<br/>todo fluye en un mismo lugar.</h2><p>Descubre cómo un estudiante vive cada momento dentro de su portal.</p></div>
      <div className="workflow-timeline" ref={timelineRef} role="tablist" aria-label="Recorridos del portal de alumnos">
        {steps.map((item, index) => <button key={item.id} id={'workflow-tab-' + item.id} type="button" role="tab" aria-selected={index === active} aria-controls="workflow-display" onClick={() => select(index)}>
          <span className="workflow-track"><motion.i style={{ scaleX: index === active ? progress : index < active ? 1 : 0 }}/></span><span className="workflow-step-number">0{index + 1}</span><span>{item.label}</span>
        </button>)}
      </div>
      <div className="workflow-player" id="workflow-display" role="tabpanel" aria-labelledby={'workflow-tab-' + step.id}>
        <div className="workflow-stage" ref={stageRef} style={{ height: 900 * scale }}>
          <div className="workflow-stage-scaler" style={{ transform: 'scale(' + scale + ')' }}>
            <motion.div className="workflow-stage-inner" animate={{ x: pan }} transition={{ duration: reduced ? 0 : .7, ease: [.22, 1, .36, 1] }}>
              <iframe ref={frameRef} title="Demostración animada del portal de alumnos" src="/portal-demo.html" loading="lazy" tabIndex={-1} aria-hidden="true" inert onLoad={sync}/>
            </motion.div>
          </div>
          {!ready && <span className="workflow-loading">Preparando el recorrido…</span>}
        </div>
      </div>
      <div className="workflow-caption"><div><span>0{active + 1} / 0{steps.length}</span><strong>{step.title}</strong></div><button type="button" onClick={() => reduced ? select((active + 1) % steps.length) : setPlaying(value => !value)} aria-label={reduced ? 'Ver siguiente recorrido' : playing ? 'Pausar demostración' : 'Reproducir demostración'}>{reduced ? <ArrowRight size={17}/> : playing ? <span className="workflow-pause-icon"/> : <Play size={17}/>}<span>{reduced ? 'Siguiente' : playing ? 'Pausar' : 'Reproducir'}</span></button></div>
    </div>
  </section>
}
