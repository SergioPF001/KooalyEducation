import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Captions, ChevronDown, Hand, Info, LockKeyhole, MessageSquare, Mic, MicOff, MoreVertical, PhoneOff, ScreenShare, Users, Video, VideoOff } from 'lucide-react'
import { useDemo } from './state'

/** A fictional external meeting, reached by the portal's real join button.
 * It never requests a camera/microphone or connects to a meeting service. */
export default function Meeting() {
  const { phase, reduced, playing } = useDemo()
  const [joined, setJoined] = useState(false)
  useEffect(() => {
    const join = () => setJoined(true)
    window.addEventListener('kooaly:join-demo', join)
    return () => window.removeEventListener('kooaly:join-demo', join)
  }, [])
  useEffect(() => {
    if (joined || phase >= 2) window.parent.postMessage({ type: 'kooaly:demo-focus', x: 460 }, location.origin)
  }, [joined, phase])
  if (!joined && phase < 2) return null

  return <motion.section className="demo-meeting" aria-label="Reunión de clase de ejemplo" initial={{ opacity: 0, scale: reduced ? 1 : 1.015 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : .42, ease: [.22, 1, .36, 1] }}>
    <div className="demo-meeting-address"><LockKeyhole size={13}/><span>meet.google.com</span><span className="demo-meeting-preview">Clase de ejemplo</span></div>
    <header className="demo-meeting-header"><span className="demo-meeting-presenter">LR</span><span>Lucía Ramírez Vega está presentando</span><ScreenShare size={18}/></header>
    <div className="demo-meeting-body">
      <div className="demo-meeting-screen">
        <div className="demo-meeting-slide">
          <span className="demo-meeting-subject">ÁLGEBRA Y FUNCIONES · BIMESTRE 1</span>
          <h2>De la función<br/>a la gráfica.</h2>
          <p>Hoy representamos una función lineal<br/>y descubrimos cómo cambia su pendiente.</p>
          <div className="demo-meeting-formula">f(x) = <span>2x + 3</span></div>
          <svg className="demo-meeting-graph" viewBox="0 0 460 340" aria-label="Gráfica de la función lineal">
            <defs><pattern id="meeting-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#e1e9f5" strokeWidth="1"/></pattern></defs>
            <rect width="460" height="340" fill="url(#meeting-grid)"/>
            <path d="M0 260H450m-290 70V10" stroke="#9aaecb" strokeWidth="1.5"/>
            <path d="m445 255 6 5-6 5m-290-248 5-7 5 7" fill="none" stroke="#9aaecb" strokeWidth="1.5"/>
            <motion.path d="M80 300 220 20" fill="none" stroke="#2d6ef0" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay: .25, ease: 'easeInOut' }}/>
            <circle cx="200" cy="60" r="6" fill="#2d6ef0" stroke="white" strokeWidth="3"/>
            <text x="215" y="65" fill="#2d6ef0" fontSize="14" fontWeight="600">(1, 5)</text><text x="441" y="282" fill="#8191a8" fontSize="14">x</text><text x="176" y="20" fill="#8191a8" fontSize="14">y</text>
          </svg>
          <span className="demo-meeting-slide-footer">Colegio Kooaly <span>01 / 08</span></span>
        </div>
        <div className="demo-meeting-sharing"><ScreenShare size={14}/> Pantalla de Lucía Ramírez Vega</div>
      </div>
      <aside className="demo-meeting-people">
        <div className="demo-meeting-person demo-meeting-teacher"><span className="demo-meeting-avatar">LR</span><div className="demo-meeting-speaking">{[0, 1, 2].map(i => <motion.i key={i} animate={{ scaleY: playing && !reduced ? [0.4, 1, .55, .85, .4] : .6 }} transition={{ duration: 1.1, repeat: Infinity, delay: i * .14, ease: 'easeInOut' }}/>)}</div><span className="demo-meeting-name">Lucía Ramírez Vega</span></div>
        <div className="demo-meeting-person"><span className="demo-meeting-avatar demo-meeting-sofia">SF</span><MicOff className="demo-meeting-muted" size={17}/><span className="demo-meeting-name">Sofía Flores · Tú</span></div>
        <div className="demo-meeting-person"><span className="demo-meeting-avatar demo-meeting-mateo">MS</span><MicOff className="demo-meeting-muted" size={17}/><span className="demo-meeting-name">Mateo Silva</span></div>
      </aside>
    </div>
    <footer className="demo-meeting-footer">
      <div className="demo-meeting-title"><strong>10:02 <span>|</span> Álgebra y Funciones</strong><span>3.º de secundaria A</span></div>
      <div className="demo-meeting-controls"><span className="demo-meeting-control demo-meeting-off"><MicOff size={22}/><ChevronDown size={12}/></span><span className="demo-meeting-control demo-meeting-off"><VideoOff size={22}/><ChevronDown size={12}/></span><span className="demo-meeting-control"><Captions size={23}/></span><span className="demo-meeting-control"><Hand size={22}/></span><span className="demo-meeting-control"><ScreenShare size={22}/></span><span className="demo-meeting-control"><MoreVertical size={22}/></span><span className="demo-meeting-control demo-meeting-leave"><PhoneOff size={24}/></span></div>
      <div className="demo-meeting-tools"><Info size={23}/><span><Users size={23}/><small>3</small></span><MessageSquare size={23}/></div>
    </footer>
    <motion.div className="demo-meeting-connected" style={{ x: '-50%' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: [0, 1, 1, 0], y: [10, 0, 0, 0] }} transition={{ duration: reduced ? 0 : 2.8, times: [0, .15, .8, 1] }}><Video size={17}/><span>Ya estás en la clase</span><Mic size={15}/></motion.div>
  </motion.section>
}
