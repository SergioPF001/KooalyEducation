export * from '../../../colegios/packages/api/src/nexa/estado'
import type { EstadoNexa } from '../../../colegios/packages/api/src/nexa/estado'
import { useDemo, noop } from './state'
export const registrarPanelNexa = () => noop
export const portalNexa = () => 'alumno' as const
export function useNexa(): EstadoNexa {
  const { step, phase } = useDemo()
  const first = '¿Tengo tareas pendientes?'
  const second = '¿Cómo puedo entregarla?'
  return { abierto: step === 'nexa' && phase >= 1, vista: 'chat', conversacionId: null, cargandoMensajes: false, falla: null, version: phase,
    pensando: phase === 2 || phase === 5, pendiente: phase === 2 ? first : phase === 5 ? second : null,
    borrador: phase === 1 ? first : phase === 4 ? second : '', mensajes: [
      ...(phase >= 3 ? [
        { id: 'nexa-u1', rol: 'usuario' as const, contenido: first, creadoEn: '2026-11-08T15:26:00Z', pensamientoMs: null, secciones: [] },
        { id: 'nexa-a1', rol: 'asistente' as const, contenido: 'Tienes pendiente la **Práctica de funciones** de Álgebra y Funciones. Puedes abrirla en **Tareas** para revisar las indicaciones y la fecha de entrega.', creadoEn: '2026-11-08T15:26:02Z', pensamientoMs: 2000, secciones: [{ id: 'tareas', titulo: 'Tareas', descripcion: 'Tus tareas y evaluaciones pendientes.', ruta: '/tareas', ubicacion: 'Académico' }] },
      ] : []),
      ...(phase >= 6 ? [
        { id: 'nexa-u2', rol: 'usuario' as const, contenido: second, creadoEn: '2026-11-08T15:26:10Z', pensamientoMs: null, secciones: [] },
        { id: 'nexa-a2', rol: 'asistente' as const, contenido: 'Abre la tarea desde el temario de tu curso, revisa el ejercicio y adjunta tu archivo. Cuando esté listo, pulsa **Enviar entrega**. Tu docente podrá revisar lo que enviaste.', creadoEn: '2026-11-08T15:26:12Z', pensamientoMs: 2000, secciones: [] },
      ] : []),
    ] }
}
