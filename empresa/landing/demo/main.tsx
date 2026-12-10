import './transport'
import './portal.css'
import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, Outlet, RouterProvider, useLocation, useNavigate } from 'react-router-dom'
import { animate, motion } from 'motion/react'
import { ContextoSesion } from '../../../colegios/packages/api/src/sesion'
import { ContextoInstitucion } from '../../../colegios/packages/api/src/institucion/contexto'
import Sidebar from '../../../colegios/apps/portal-alumnos/src/components/layout/Sidebar'
import CursoDetallePage from '../../../colegios/apps/portal-alumnos/src/pages/classes/CursoDetallePage'
import LectorEntrega from '../../../colegios/apps/portal-alumnos/src/components/curso/LectorEntrega'
import VisorEvaluacion from '../../../colegios/apps/portal-alumnos/src/pages/classes/curso/VisorEvaluacion'
import VisorLeccion from '../../../colegios/apps/portal-alumnos/src/pages/classes/curso/VisorLeccion'
import QuizPage from '../../../colegios/apps/portal-alumnos/src/pages/classes/QuizPage'
import HomePage from '../../../colegios/apps/portal-alumnos/src/pages/dashboard/HomePage'
import MensajeriaPage from '../../../colegios/apps/portal-alumnos/src/pages/messages/MensajeriaPage'
import { usuario, actor } from '../../landing-preview/demo'
import { tarea } from './curso'
import { snapshot, update, useDemo, type State } from './state'
import Meeting from './Meeting'

function Task() { return <LectorEntrega entrega={tarea}/> }
function routeFor({ step, phase }: State) {
  if (step === 'nexa') return '/home'
  if (step === 'message') return '/mensajes'
  const reader = step === 'task' ? 'tarea/tarea-demo' : step === 'quiz' ? (phase === 0 ? 'evaluacion/evaluacion-demo' : 'quiz/evaluacion-demo') : 'leccion/leccion-demo'
  return '/clases/matematica/' + reader
}
function Driver() {
  const state = useDemo()
  const destination = routeFor(state)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useLayoutEffect(() => {
    if (pathname !== destination) void navigate(destination, { replace: true })
  }, [destination, pathname, navigate])
  return null
}
function Material() {
  const { step, cycle } = useDemo()
  return <VisorLeccion key={step + cycle}/>
}
function PortalLayout() {
  return <div className="portal-shell flex h-screen overflow-hidden bg-background"><Sidebar/><div className="portal-content min-w-0 flex-1"><Driver/><Outlet/></div></div>
}
function Stage() {
  const [router] = useState(() => createMemoryRouter([{ element: <PortalLayout/>, children: [
    { path: '/home', element: <HomePage/> }, { path: '/mensajes', element: <MensajeriaPage/> },
    { path: '/clases/:asignacionId', element: <CursoDetallePage/>, children: [
      { path: 'tarea/:actividadId', element: <Task/> },
      { path: 'evaluacion/:actividadId', element: <VisorEvaluacion/> },
      { path: 'leccion/:leccionId', element: <Material/> },
    ] },
    { path: '/clases/:asignacionId/quiz/:evaluacionId', element: <QuizPage/> },
  ] }], { initialEntries: [routeFor(snapshot())] }))
  return <RouterProvider router={router}/>
}

function byText(text: string) {
  return [...document.querySelectorAll<HTMLElement>('button,h2,h3,p,label,textarea')].find(e => e.textContent?.trim() === text && e.getBoundingClientRect().width > 0)
}
function target(state: State): HTMLElement | null | undefined {
  const { step, phase } = state
  if (step === 'task') return phase >= 3 ? byText('Tu entrega') : phase >= 2 ? byText('Enviar entrega') : document.querySelector<HTMLElement>('label:has(input[type=file])')
  if (step === 'quiz') return phase === 0 ? byText('Comenzar ahora') : phase === 1 ? byText('Empezar evaluación') : phase === 2 ? [...document.querySelectorAll<HTMLButtonElement>('button')].find(e => e.textContent?.includes('11') && e.getBoundingClientRect().width > 100) : phase === 3 ? byText('Terminar evaluación') : document.querySelector<HTMLElement>('main h2')
  if (step === 'material') return phase === 0 ? document.querySelector<HTMLElement>('article h2') : phase === 1 ? document.querySelector<HTMLElement>('[aria-label="Acercar (Ctrl +)"]') : phase === 2 ? document.querySelector<HTMLElement>('[aria-label="Panel"]') : document.querySelector<HTMLElement>('[aria-label="Página 2"]')
  if (step === 'message') return phase === 0 ? byText('Lucía Ramírez Vega') : phase < 3 ? document.querySelector<HTMLElement>('[aria-label="Escribir un mensaje"]') : byText('Sí, profesora. Ya revisé el material, ¡gracias!')
  if (step === 'live') return byText('Unirte a la clase')
  return phase === 0 ? document.querySelector<HTMLElement>('[aria-label="Nexa"]') : document.querySelector<HTMLElement>('section[aria-label="Nexa"] textarea')
}

/** Animate the cursor towards the actual control's DOM bounds. Never guess
 * coordinates or scale individual parts of the original portal. */
function Choreography() {
  const state = useDemo()
  const [point, setPoint] = useState({ x: 840, y: 460 })
  useEffect(() => {
    // Once inside the meeting, its presentation owns the mobile framing.
    if (state.step === 'live' && state.phase >= 2) return
    const stops: (() => void)[] = []
    let raf = 0
    let attempts = 0
    const locate = () => {
      const el = target(state)
      if (!el || (el instanceof HTMLButtonElement && el.disabled)) {
        if (++attempts < 360) raf = requestAnimationFrame(locate)
        return
      }
      let parent = el.parentElement
      let scrollDelta = 0
      while (parent && parent !== document.body) {
        if (parent.scrollHeight > parent.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(parent).overflowY)) {
          const bounds = el.getBoundingClientRect()
          const viewport = parent.getBoundingClientRect()
          // Keep a control in place if it is already visible. Re-centering
          // every step used to move the document back and forth unnecessarily.
          const offset = bounds.top < viewport.top + 32 ? bounds.top - viewport.top - 48 : bounds.bottom > viewport.bottom - 32 ? bounds.bottom - viewport.bottom + 48 : 0
          const end = Math.max(0, Math.min(parent.scrollHeight - parent.clientHeight, parent.scrollTop + offset))
          const node = parent
          scrollDelta += end - node.scrollTop
          const scrolling = animate(node.scrollTop, end, { duration: state.reduced ? 0 : .5, ease: [.22, 1, .36, 1], onUpdate: value => { node.scrollTop = value } })
          stops.push(() => scrolling.stop())
        }
        parent = parent.parentElement
      }
      const rect = el.getBoundingClientRect()
      const x = Math.max(70, Math.min(1290, rect.left + rect.width * .6))
      const y = Math.max(80, Math.min(860, rect.top - scrollDelta + rect.height / 2))
      setPoint({ x, y })
      // On phones keep the complete reader/question in frame, rather than
      // centering a right-aligned button and cutting the question in half.
      const surface = el.closest('article') ?? el.closest('section[aria-label="Nexa"]') ?? (state.step === 'quiz' ? document.querySelector('main > div') : el.closest('section'))
      const area = surface?.getBoundingClientRect()
      window.parent.postMessage({ type: 'kooaly:demo-focus', x: area ? area.left + area.width / 2 : x }, location.origin)
      if (state.step === 'material' && state.phase > 0 || state.step === 'live' && state.phase === 1) {
        const timer = window.setTimeout(() => el.click(), state.reduced ? 0 : 550)
        stops.push(() => clearTimeout(timer))
      }
    }
    raf = requestAnimationFrame(locate)
    return () => { cancelAnimationFrame(raf); stops.forEach(stop => stop()) }
  }, [state.step, state.phase, state.cycle, state.reduced])
  return <>
    {!state.reduced && <motion.div className="demo-pointer" animate={{ x: point.x, y: point.y, opacity: state.step === 'live' && state.phase >= 2 ? 0 : 1 }} transition={{ duration: .5, ease: [.22, 1, .36, 1] }}>
      <svg width="24" height="30" viewBox="0 0 24 30" fill="none"><path d="M2 2v20l5-5 4.5 9 4-2-4.5-8.5 7.5-.5L2 2Z" fill="#191f29" stroke="white" strokeWidth="1.8" strokeLinejoin="round"/></svg>
      <motion.span key={state.step + state.phase} style={{ position: 'absolute', left: -10, top: -10, width: 32, height: 32, border: '2px solid #2d6ef0', borderRadius: '50%' }} initial={{ opacity: 0, scale: .5 }} animate={{ opacity: [0, .5, 0], scale: [.5, .7, 1.4] }} transition={{ delay: .5, duration: .4 }}/>
    </motion.div>}
  </>
}

function Demo() {
  const state = useDemo()
  useLayoutEffect(() => {
    if (state.step === 'nexa' && state.phase > 0) document.documentElement.dataset.nexa = 'abierto'
    else delete document.documentElement.dataset.nexa
  }, [state.step, state.phase])
  return <ContextoSesion value={{ usuario, actor, comprobando: false, puede: () => true, salir: async () => {} } as never}>
    <ContextoInstitucion value={{ datos: null, logo: '/kooaly-mark.png', logoOscuro: null, cargando: false, refrescando: false, bajandoLogo: false, bajandoLogoOscuro: false, recargar() {}, aplicar() {} }}>
      <Stage/>
      {state.step === 'live' && <Meeting key={state.cycle}/>}
      <Choreography/>
    </ContextoInstitucion>
  </ContextoSesion>
}

function receive(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'kooaly:demo') return
  const { step, phase, cycle, reduced, playing } = event.data
  if (!['task', 'quiz', 'message', 'live', 'material', 'nexa'].includes(step) || !Number.isInteger(phase) || phase < 0 || phase > 6 || !Number.isInteger(cycle)) return
  const previous = snapshot()
  if (step === previous.step && phase === previous.phase && cycle === previous.cycle && reduced === previous.reduced && playing === previous.playing) return
  update({ step, phase, cycle, reduced: !!reduced, playing: !!playing })
}
window.addEventListener('message', receive)
// Deterministic review URLs in development; never an API or a real session.
if (import.meta.env.DEV && window.parent === window) {
  const query = new URLSearchParams(location.search)
  const step = query.get('step')
  const phase = Number(query.get('phase') ?? 0)
  if (step && ['task', 'quiz', 'message', 'live', 'material', 'nexa'].includes(step) && Number.isInteger(phase) && phase >= 0 && phase <= 6) update({ ...snapshot(), step: step as State['step'], phase })
}
const root = createRoot(document.getElementById('root')!)
root.render(<Demo/>)
if (import.meta.hot) import.meta.hot.dispose(() => { root.unmount(); window.removeEventListener('message', receive) })
// Prepare the real PDF reader, fonts and document before starting the clock,
// instead of loading a large module in the middle of a narrated interaction.
void Promise.allSettled([
  import('../../../colegios/packages/api/src/visor-pdf/VisorPdf'),
  import('../../../colegios/packages/api/src/visor-pdf/pdfjs').then(module => module.cargarPdfjs()),
  document.fonts.ready,
  fetch('/demo/funciones.pdf'),
]).then(() => window.parent.postMessage({ type: 'kooaly:demo-ready' }, location.origin))
