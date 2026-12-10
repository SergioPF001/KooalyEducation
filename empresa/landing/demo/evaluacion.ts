import type { Pregunta, Quiz } from '../../../colegios/apps/portal-alumnos/src/data/quiz'
import type { Respuesta } from '../../../colegios/apps/portal-alumnos/src/datos/evaluacion'
import { useDemo, noop } from './state'
import { useEffect, useState } from 'react'
export const estaRespondida = (p: Pregunta, r: Record<string, Respuesta>) => !!r[p.id]
const quiz: Quiz = { actividadId: 'evaluacion-demo', titulo: 'Evaluación de funciones', limiteSegundos: 1200, intentosMax: 1, intentosUsados: 0, puntajeTotal: 20, preguntas: [
  { id: 'pregunta-demo', tipo: 'opcion', enunciado: 'Si f(x) = 2x + 3, ¿cuánto vale f(4)?', ayuda: 'Selecciona una respuesta.', puntaje: 20,
    opciones: [{ id: 'a', texto: '8' }, { id: 'b', texto: '11' }, { id: 'c', texto: '14' }, { id: 'd', texto: '6' }] },
] }
export function useEvaluacion() {
  const { phase, playing } = useDemo()
  const [elapsed, setElapsed] = useState(0)
  const running = playing && phase >= 2 && phase < 4
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setElapsed(value => value + 1), 1000)
    return () => clearInterval(timer)
  }, [running])
  return { quiz, fase: phase >= 4 ? 'enviada' : phase >= 2 ? 'rindiendo' : 'antes',
    respuestas: phase >= 3 ? { 'pregunta-demo': { tipo: 'opcion', elegidas: ['b'] } } : {}, restante: 1200 - elapsed,
    entrega: null, resumenIntento: { respondidas: 1, duracionSegundos: elapsed }, intentosUsados: phase > 1 ? 1 : 0,
    responder: noop, abrir: { enCurso: false, error: null, ejecutar: async () => true }, enviar: { enCurso: false, error: null, ejecutar: async () => true }, cargando: false, error: null, recargar: noop }
}
