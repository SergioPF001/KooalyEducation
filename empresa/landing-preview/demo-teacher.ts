// Datos ficticios para mostrar las páginas reales del portal docente.
import { cursos as cursosAlumno } from './demo'
export { useChat, useForo, useCategoriasForo, useMiAulaForo, useAccionesForo } from './demo'

const listo = { cargando: false, refrescando: false, error: null, recargar() {} }
export const usuario = { id: 'demo-docente', nombres: 'Lucía', apellidos: 'Ramírez Vega', email: 'lucia@colegio.example', avatarUrl: null, roles: ['docente'] }
export const actor = { usuarioId: usuario.id, alumnoId: null, docenteId: 'docente-1', apoderadoId: null, roles: ['docente'], permisos: [] }
export const perfil = { papel: 'docente', nombres: usuario.nombres, apellidos: usuario.apellidos, email: usuario.email }
export const useCuenta = () => ({ nombre: 'Lucía', apellido: 'Ramírez Vega', nombreCompleto: 'Lucía Ramírez Vega', iniciales: 'LR', email: usuario.email, avatar: null, tipoCuenta: 'Docente' })
export const cursos = cursosAlumno.map((c, i) => ({
  id: c.id, cursoId: c.id, area: c.area, categoria: '3.º de secundaria A',
  categoriaBg: 'bg-primary-container text-on-primary-container', titulo: c.titulo,
  progreso: c.progreso, horario: ['Lun, 07:45', 'Mar, 09:25', 'Mié, 11:05'][i],
  matriculados: 28, anio: 2026,
}))
export const useCursos = () => ({ ...listo, cursos })
export const bloques = Array.from({ length: 5 }, (_, dia) => cursos.slice(0, 2).map((c, i) => ({
  id: `bloque-${dia}-${i}`, titulo: c.titulo, cursoId: c.id, docente: 'Lucía Ramírez Vega',
  detalle: c.categoria, modalidad: 'Presencial', dia, inicio: 465 + i * 100, fin: 510 + i * 100,
  tipo: 'clase', color: i === 0 ? 'blue' : 'green',
}))).flat()
export const useHorario = () => ({ ...listo, bloques })
export const actividades = [
  { id: 'tarea-1', tipo: 'Tarea calificada', titulo: 'Práctica de funciones', curso: cursos[0].titulo, cursoId: cursos[0].id, asignacionId: cursos[0].id, vence: '2026-12-08T21:00:00Z', estado: 'Por calificar', entregados: 18, total: 28, calificados: 4 },
  { id: 'tarea-2', tipo: 'Tarea no calificada', titulo: 'Comprensión lectora', curso: cursos[1].titulo, cursoId: cursos[1].id, asignacionId: cursos[1].id, vence: '2026-12-17T15:00:00Z', estado: 'Pendiente', entregados: 9, total: 28, calificados: 0 },
]
export const useActividadesDocente = () => ({ ...listo, actividades })
export const usePeriodos = () => ({ ...listo, periodos: [{ id: 'periodo-1', numero: 1, nombre: 'I Bimestre' }], actual: { id: 'periodo-1', numero: 1, nombre: 'I Bimestre' } })
export const useMatrizDeSeccion = () => ({ ...listo,
  competencias: [{ id: 'competencia-1', descripcion: 'Resuelve problemas de cantidad', criterios: [{ id: 'criterio-1', descripcion: 'Traduce cantidades a expresiones numéricas' }, { id: 'criterio-2', descripcion: 'Argumenta afirmaciones sobre relaciones numéricas' }] }],
  alumnos: [
    { alumnoId: 'alumno-1', nombre: 'Sofía Flores', codigo: 'A000024', avatarUrl: null, notas: { 'criterio-1': 18, 'criterio-2': 16 }, promedio: 17, logro: 'A' },
    { alumnoId: 'alumno-2', nombre: 'Carlos Pérez', codigo: 'A000025', avatarUrl: null, notas: { 'criterio-1': 17, 'criterio-2': 15 }, promedio: 16, logro: 'A' },
  ], tareas: { actividades: [], notas: {} },
})
