export * from '../../landing-preview/demo'
import { cursos, listo } from '../../landing-preview/demo'
import type { Conversacion, Persona } from '../../../colegios/apps/portal-alumnos/src/data/mensajeria'
import { useDemo, noop } from './state'
export function useCursosInicio() {
  const { step } = useDemo()
  return { ...listo, cursos: cursos.map(c => ({ ...c, enVivo: step === 'live' && c.id === 'matematica' ? { url: 'https://meet.google.com/', franja: '10:00 – 11:00' } : null })) }
}
const gente: Persona[] = [
  { id: 'docente-demo', nombre: 'Lucía Ramírez Vega', usuario: 'Lucía', correo: 'lucia@colegio.example', rol: 'profesor', online: false },
  { id: 'yo', nombre: 'Sofía Flores', usuario: 'Sofía', correo: 'sofia@colegio.example', rol: 'alumno', online: true },
]
export function useChat() {
  const { phase } = useDemo()
  const activa: Conversacion = { id: 'chat-demo', nombre: 'Lucía Ramírez Vega', personaId: 'docente-demo', esGrupo: false, participantes: ['yo', 'docente-demo'], hora: '10:26', escribiendo: [], mensajes: [
    { id: 'mensaje-1', autorId: 'docente-demo', hora: '10:24', divisor: 'Hoy', texto: 'Hola, Sofía. ¿Pudiste revisar la guía de funciones?' },
    { id: 'mensaje-2', autorId: 'docente-demo', hora: '10:25', texto: 'Si tienes alguna duda, escríbeme por aquí.' },
    ...(phase >= 3 ? [{ id: 'mensaje-3', autorId: 'yo', hora: '10:26', texto: 'Sí, profesora. Ya revisé el material, ¡gracias!' }] : []),
  ] }
  return { conversaciones: [activa, { ...activa, id: 'grupo-demo', nombre: '3.º de secundaria A', esGrupo: true, personaId: undefined, mensajes: [], hora: 'Ayer' }], gente, directorio: gente, activa, activaId: activa.id,
    abrir: noop, enviar: async () => true, adjuntos: [], adjuntar: noop, quitarAdjunto: noop, limpiarAdjuntos: noop, escribirA: async () => {}, silenciar: async () => {}, archivar: async () => {}, cargandoChats: false, cargandoHilo: false, error: null, recargar: noop }
}
