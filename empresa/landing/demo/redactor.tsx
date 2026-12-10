import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { animate } from 'motion/react'
import Redactor from '../../../colegios/apps/portal-alumnos/src/components/mensajeria/Redactor'
import { useDemo } from './state'
const message = 'Sí, profesora. Ya revisé el material, ¡gracias!'
export default function RedactorDemo(props: ComponentProps<typeof Redactor>) {
  const { phase, cycle, playing, reduced } = useDemo()
  const [letters, setLetters] = useState(0)
  const controls = useRef<ReturnType<typeof animate> | null>(null)
  useEffect(() => {
    if (phase !== 1) return
    const typing = animate(0, message.length, { duration: reduced ? 0 : 1.5, ease: 'linear', onUpdate: value => setLetters(Math.floor(value)) })
    controls.current = typing
    return () => { typing.stop(); controls.current = null }
  }, [phase, cycle, reduced])
  useEffect(() => {
    if (playing) controls.current?.play()
    else controls.current?.pause()
  }, [phase, playing])
  return <Redactor {...props} texto={phase === 1 ? message.slice(0, letters) : phase === 2 ? message : ''}/>
}
