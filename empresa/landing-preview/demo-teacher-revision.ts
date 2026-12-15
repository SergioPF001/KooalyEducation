// Entrega ficticia para fotografiar la corrección real del docente.
export const NOTA_MAXIMA = 20
const alumnos = [
  { alumnoId: 'alumno-1', nombre: 'Sofía Flores', codigo: 'A000024', avatar: null, estado: 'Por calificar', entrego: true, entregaId: 'entrega-1', nota: null, entregadoEl: '10 dic. 2026 · 09:15', grupoId: null },
  { alumnoId: 'alumno-2', nombre: 'Carlos Pérez', codigo: 'A000025', avatar: null, estado: 'Calificado', entrego: true, entregaId: 'entrega-2', nota: 17, entregadoEl: '09 dic. 2026 · 16:30', grupoId: null },
]
export const useRevision = () => ({ actividad: { id: 'tarea-1', titulo: 'Práctica de funciones', tipo: 'tarea_calificada' }, consigna: 'Resuelve los ejercicios de la unidad 1.', alumnos, miembrosGrupo: [], grupal: false, alumno: alumnos[0], indice: 0, calificados: 1, elegir() {}, irA() {}, calificar: { enCurso: false, ejecutar: async () => true }, calificarGrupo: { enCurso: false, ejecutar: async () => true }, cargando: false, error: null, recargar() {} })
export const useEntregaDe = () => ({ entrega: { id: 'entrega-1', texto: 'Resolví los ejercicios usando tablas de valores y comprobé los resultados con las gráficas.', retroalimentacion: '', criteriosCumplidos: [], intentos: [{ id: 'intento-1', numero: 1, entregadoEn: '2026-12-10T14:15:00Z', texto: 'En el primer ejercicio identifiqué que y = 4x. Completé la tabla de valores y luego ubiqué los puntos en el plano cartesiano. En el segundo ejercicio, la pendiente indica cuánto aumenta el costo por cada unidad.', archivos: [] }] }, archivos: [], cargando: false, error: null, recargar() {} })
