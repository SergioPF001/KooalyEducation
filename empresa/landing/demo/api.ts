export * from '../../../colegios/packages/api/src/index'
import { useConsulta as realConsulta } from '../../../colegios/packages/api/src/consulta'
import { useEffect, useRef, useState } from 'react'
import { animate } from 'motion/react'
import { useDemo, noop } from './state'
/** Data adapters only; every visual component still comes from @kooaly/api. */
export function useConsulta<T>(fetcher: (signal: AbortSignal) => Promise<T>, dependencies: readonly unknown[], options?: Parameters<typeof realConsulta>[2]) {
  const { phase, step } = useDemo()
  // A narrated step is not a new query key. Preserve the visible reader while
  // refreshing the submitted delivery in the background, just like the portal.
  const query = realConsulta(fetcher, dependencies, options)
  const submitted = step === 'task' && phase >= 3
  const previous = useRef(submitted)
  useEffect(() => {
    if (previous.current !== submitted) query.recargar()
    previous.current = submitted
  }, [submitted, query.recargar])
  return query
}
export function useAdjuntos() {
  const { step, phase, cycle, playing, reduced } = useDemo()
  const [uploaded, setUploaded] = useState(0)
  const controls = useRef<ReturnType<typeof animate> | null>(null)
  useEffect(() => {
    if (step !== 'task' || phase !== 1) return
    const upload = animate(0, 100, { duration: reduced ? 0 : 2.2, ease: 'linear', onUpdate: value => setUploaded(Math.round(value)) })
    controls.current = upload
    return () => { upload.stop(); controls.current = null }
  }, [step, phase, cycle, reduced])
  useEffect(() => {
    if (playing) controls.current?.play()
    else controls.current?.pause()
  }, [phase, playing])
  const adjuntos = step === 'task' && phase > 0 && phase < 3 ? [{ id: 'adjunto-demo', archivoId: phase >= 2 ? 'material-demo' : undefined, nombre: 'Mi práctica de funciones.pdf', peso: '24 KB', avance: phase >= 2 ? 100 : uploaded }] : []
  return { adjuntos, idsListos: phase >= 2 ? ['material-demo'] : [], subiendo: step === 'task' && phase === 1, agregar: noop, quitar: noop, limpiar: noop }
}
