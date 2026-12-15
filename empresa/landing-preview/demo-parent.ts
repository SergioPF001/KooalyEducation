// Datos ficticios para las capturas del portal de familias.
import { cursos as cursosAlumno, notas as notasAlumno, bloques as bloquesAlumno, useChat as chatAlumno } from './demo'

const listo = { cargando: false, refrescando: false, error: null, recargar() {} }
export const usuario = { id: 'demo-padre', nombres: 'Elena', apellidos: 'Flores', email: 'elena@colegio.example', avatarUrl: null, roles: ['apoderado'] }
export const actor = { usuarioId: usuario.id, alumnoId: null, docenteId: null, apoderadoId: 'apoderado-1', roles: ['apoderado'], permisos: [] }
export const perfil = { papel: 'apoderado', nombres: usuario.nombres, apellidos: usuario.apellidos, email: usuario.email }
export const useCuenta = () => ({ nombre: 'Elena', apellido: 'Flores', nombreCompleto: 'Elena Flores', iniciales: 'EF', email: usuario.email, avatar: null, tipoCuenta: 'Apoderado' })
export const hijo = { id: 'demo-alumno', nombre: 'Sofía Flores', grado: '3.º de secundaria A', nivel: 'Secundaria', avatar: '', codigo: 'A000024', matriculaId: 'matricula-1', aulaId: 'aula-1' }
export const usePupilos = () => ({ ...listo, hijos: [hijo] })
export const cursos = cursosAlumno.map(c => ({ id: c.id, curso: c.titulo, titulo: c.titulo, area: c.area, docente: c.profesor, profesor: c.profesor, progreso: c.progreso, finalizado: false, anio: 2026 }))
export const useCursosInicioDelHijo = () => ({ ...listo, cursos })
export const slugDe = (nombre: string) => nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const periodos = [{ id: 'periodo-1', numero: 1, nombre: 'I Bimestre', tipo: 'bimestre' }]
const detalle = notasAlumno.map((c, i) => ({ cursoId: c.slug, cursoNombre: c.curso, areaNombre: c.area, competencias: c.competencias.map(x => ({ id: x.id, descripcion: x.label, tareas: false, criterios: x.criterios.map(y => ({ id: y.id, descripcion: y.label, nota: y.nota, calificadoEn: `2026-12-0${i + 3}T12:00:00Z` })) })) }))
const resumen = detalle.map(c => ({ cursoId: c.cursoId, cursoNombre: c.cursoNombre, promedio: 17, nota: 17, logro: 'A' }))
export const useNotasDe = () => ({ ...listo, cursos: detalle, resumen, periodos, periodoId: periodos[0].id })
export const useHorarioDe = () => ({ ...listo, bloques: bloquesAlumno.map(b => ({ ...b, profesor: b.profesor, ambiente: b.aula })) })
export const useEntregasHorarioDe = () => ({ ...listo, entregas: [] })
export const useAnioActivo = () => 2026
export const usePagosDe = () => ({ ...listo, deudaTotal: 859, cargos: [
  { id: 'cargo-1', concepto: 'Pensión escolar', periodoMes: '2026-12-02', monto: 859, saldo: 859, venceEn: '2026-12-16', estado: 'pendiente' },
  { id: 'cargo-2', concepto: 'Pensión escolar', periodoMes: '2026-11-02', monto: 859, saldo: 0, venceEn: '2026-11-16', estado: 'pagado' },
], pagos: [
  { id: 'pago-1', concepto: 'Pensión escolar · Noviembre', monto: 859, pagadoEn: '2026-11-10T12:00:00Z', medio: 'Transferencia', medioCodigo: 'transferencia', referencia: 'TRX-2026-1042', comprobanteId: null, comprobante: null },
] })
export const useFormasDePago = () => ({ formas: { cuentas: [], yape: null, plin: null, pagoEnLinea: false }, cargando: false, error: null })
export const useChat = () => chatAlumno()
