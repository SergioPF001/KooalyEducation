import type { CursoDetalle, Entrega, Evaluacion } from '../../../colegios/apps/portal-alumnos/src/data/curso-detalle'
import { useDemo, noop } from './state'
export const tarea: Entrega = {
  id: 'tarea-demo', tipo: 'Tarea calificada', titulo: 'Práctica de funciones', tituloLargo: 'Práctica de funciones', estado: 'Pendiente',
  disponibilidad: 'Disponible hasta el 12 de noviembre', cierraEn: '2026-11-12T23:00:00-05:00', intentosMax: 2, intentosUsados: 0,
  consigna: [{ tipo: 'subtitulo', texto: 'Resuelve y explica tu procedimiento' }, { tipo: 'parrafo', texto: 'Representa la función f(x) = 2x + 3. Adjunta tu desarrollo en PDF e indica cómo encontraste los valores de la tabla.' }],
  criterios: [{ titulo: 'Procedimiento', descripcion: 'Explica cada paso de la resolución.', peso: 60 }, { titulo: 'Representación', descripcion: 'Presenta la tabla y la gráfica de la función.', peso: 40 }], minimoAprobacion: 55,
}
export const evaluacion: Evaluacion = { id: 'evaluacion-demo', titulo: 'Evaluación de funciones', tituloLargo: 'Evaluación de funciones · Primer bimestre', estado: 'Pendiente', detalle: 'Disponible hasta el 12 de noviembre', intentosMax: 1, intentosUsados: 0, disponible: true }
export const curso: CursoDetalle = { id: 'matematica', titulo: 'Álgebra y Funciones', progreso: 84, plan: [
  { tipo: 'modulo', modulo: { id: 'modulo-demo', numero: 1, titulo: 'Semana 1 – Semana 8', lecciones: [
    { id: 'leccion-demo', titulo: 'Funciones y sus representaciones', estado: 'completada', unidad: 'Bimestre 1 · Semana 1 – Semana 8', contenido: [] },
  ] } },
  { tipo: 'entrega', entrega: tarea, unidadId: 'modulo-demo' },
  { tipo: 'evaluacion', evaluacion, unidadId: 'modulo-demo' },
  { tipo: 'modulo', modulo: { id: 'modulo-2', numero: 2, titulo: 'Semana 9 – Semana 16', lecciones: [] } },
] }
export function useCursoDetalle() {
  const { step, phase } = useDemo()
  const plan = curso.plan.map(item => item.tipo === 'entrega' && step === 'task' && phase >= 3 ? { ...item, entrega: { ...tarea, estado: 'Entregada' } } : item)
  return { curso: { ...curso, plan }, noExiste: false, cargando: false, refrescandoTemario: false, error: null, recargar: noop, recargarTemario: noop, recargarAnuncios: noop }
}
const contenido = [{ tipo: 'archivo', id: 'material-demo', archivoId: 'material-demo', nombre: 'Funciones y representaciones.pdf', peso: '24 KB' }]
export const useLeccion = () => ({ contenido, cargando: false, error: null, recargar: noop })
export const ESTADO_ENTREGA = { entregada: 'Entregada', corregida: 'Corregida', pendiente: 'Pendiente' }
