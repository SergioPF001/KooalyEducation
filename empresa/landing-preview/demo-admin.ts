// Datos ficticios para capturar los componentes reales del panel administrativo.
const listo = { cargando: false, refrescando: false, error: null, recargar() {} }
export const usuario = { id: 'demo-admin', nombres: 'Ana', apellidos: 'Torres', email: 'ana@colegio.example', avatarUrl: null, roles: ['admin'], superAdmin: true }
export const actor = { usuarioId: usuario.id, alumnoId: null, docenteId: null, apoderadoId: null, roles: ['admin'], permisos: [] }
export const perfil = { papel: 'admin', nombres: usuario.nombres, apellidos: usuario.apellidos, email: usuario.email }
export const institucion = { id: 'colegio-demo', nombre: 'Colegio de muestra', directorNombre: 'Ana Torres', codigoModular: null, ruc: null, direccionFiscal: null, pais: 'Perú', correoSoporte: 'soporte@colegio.example', telefonoSoporte: null, logoArchivoId: null, logoOscuroArchivoId: null, marcaSidebarSvg: null, plantillaBoleta: 'base', plan: 'anual', horaEntrada: '07:45', horaSalida: '14:30', zonaHoraria: 'America/Lima', actualizadoEn: '2026-12-10T00:00:00Z' }
export const soles = (monto: number) => `S/ ${monto.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`
export const useCuenta = () => ({ nombre: 'Ana', apellido: 'Torres', nombreCompleto: 'Ana Torres', iniciales: 'AT', email: usuario.email, avatar: null, tipoCuenta: 'Dirección del colegio' })

export const aulas = [
  { id: 'aula-1', nombre: '3.º de secundaria A', nivel: 'Secundaria', nivelNombre: 'Secundaria', turno: 'Mañana', tutor: 'Lucía Ramírez Vega', cursos: ['Álgebra y Funciones', 'Comunicación', 'Ciencia y Tecnología'], docentes: [{ curso: 'Álgebra y Funciones', docente: 'Lucía Ramírez Vega' }], alumnos: 28, matriculados: 28, cupo: 30, ciclo: '2026', gradoId: 'grado-3', letra: 'A', anioLectivoId: 'anio-2026', matriculaAbierta: true, novedad: 'Últimos cupos' },
  { id: 'aula-2', nombre: '3.º de secundaria B', nivel: 'Secundaria', nivelNombre: 'Secundaria', turno: 'Mañana', tutor: 'Daniela Rojas', cursos: ['Álgebra y Funciones', 'Comunicación'], docentes: [{ curso: 'Comunicación', docente: 'Luis Mendoza' }], alumnos: 26, matriculados: 26, cupo: 30, ciclo: '2026', gradoId: 'grado-3', letra: 'B', anioLectivoId: 'anio-2026', matriculaAbierta: true, novedad: 'Matrícula abierta' },
]
export const useAulas = () => ({ ...listo, aulas })
export const useAulasPanel = () => ({ ...listo, aulas, anioLectivoId: 'anio-2026' })
export const useNiveles = () => ({ ...listo, niveles: [{ id: 'nivel-1', nombre: 'Secundaria', grados: [{ id: 'grado-3', nombre: '3.º de secundaria' }] }] })
export const cursos = [
  { id: 'curso-1', codigo: 'MAT-03', nombre: 'Álgebra y Funciones', docente: 'Lucía Ramírez Vega', nivel: 'Secundaria', grado: '3.º de secundaria', gradoId: 'grado-3', area: 'Matemática', areaId: 'area-1', horasSemanales: 5, secciones: 2, dias: [], alumnos: 54, bimestre: 'I Bimestre', actualizado: '', estado: 'En curso' },
  { id: 'curso-2', codigo: 'COM-03', nombre: 'Comunicación', docente: 'Luis Mendoza', nivel: 'Secundaria', grado: '3.º de secundaria', gradoId: 'grado-3', area: 'Comunicación', areaId: 'area-2', horasSemanales: 4, secciones: 2, dias: [], alumnos: 54, bimestre: 'I Bimestre', actualizado: '', estado: 'En curso' },
  { id: 'curso-3', codigo: 'CIE-03', nombre: 'Ciencia y Tecnología', docente: 'Daniela Rojas', nivel: 'Secundaria', grado: '3.º de secundaria', gradoId: 'grado-3', area: 'Ciencias', areaId: 'area-3', horasSemanales: 4, secciones: 1, dias: [], alumnos: 28, bimestre: 'I Bimestre', actualizado: '', estado: 'En curso' },
]
export const useCursosExplorador = () => ({ ...listo, cursos })
export const cuentas = [
  { id: 'alumno-1', nombre: 'Sofía Flores', detalle: '3.º de secundaria A', vinculo: '3.º de secundaria A', email: 'sofia@colegio.example', avatarUrl: null, telefono: '—', alta: '05 mar. 2026', altaOrden: 1772670000000, activa: true, enLinea: false },
  { id: 'alumno-2', nombre: 'Carlos Pérez', detalle: '3.º de secundaria A', vinculo: '3.º de secundaria A', email: 'carlos@colegio.example', avatarUrl: null, telefono: '—', alta: '05 mar. 2026', altaOrden: 1772670000000, activa: true, enLinea: false },
]
export const useCuentasPanel = () => ({ ...listo, cuentas, total: cuentas.length })
export const useAccesosAdministrativos = () => ({ ...listo, accesos: [], candidatos: [], asignar: async () => {} })
export const useAccionesCuentas = () => ({ cambiarEstado: async () => {}, eliminar: async () => {} })
export const useUltimoMensaje = () => ({ ultimo: new Map([['alumno-1', '2026-12-10T09:24:00Z']]) })
export const useNominaDeAulas = () => ({ ...listo, alumnos: cuentas.map(c => ({ id: c.id, alumnoId: c.id, nombre: c.nombre, codigo: 'A000024', email: c.email, aula: c.detalle, aulaId: 'aula-1', avatarUrl: null })) })
const diasAsistencia = Array.from({ length: 12 }, (_, i) => i + 1)
  .filter(dia => ![0, 6].includes(new Date(2026, 11, dia).getDay()))
  .map(dia => ({
    dia: `2026-12-${String(dia).padStart(2, '0')}`,
    estado: dia === 4 ? 'tardanza' : dia === 10 ? 'falta' : 'asistio',
    entrada: dia === 10 ? null : dia === 4 ? '08:10' : '07:45',
    salida: dia === 10 ? null : '14:30',
  }))
export const useDiasDeAsistencia = () => ({ ...listo, dias: diasAsistencia })
export const useReportePagos = () => ({ ...listo, alumnos: cuentas.map((c, i) => ({ id: c.id, matriculaId: `matricula-${i + 1}`, nombre: c.nombre, avatarUrl: null, email: c.email, aula: c.detalle, nivel: 'Secundaria', apoderado: 'Elena Flores', desde: 2026, emitidas: 10, pagos: i ? 10 : 9, impagas: i ? 0 : 1, ultimoPago: '10 nov.', ultimoPagoOrden: 1794297600000, deuda: i ? 0 : 859, beca: false, estado: i ? 'Al día' : 'Con deuda', retirada: false })) })
export const useTablero = () => ({ ...listo, tablero: { recaudacionMes: 51359, porCobrar: 3040, vencido: 859, tasaCobranza: 94.3, pensionPromedio: 859, alumnos: 54, docentes: 8, apoderados: 48, aulas: 2 }, kpis: [
  { label: 'Recaudado del mes', valor: 'S/ 51,359', vs: 'vs S/ 47,800 mes anterior', delta: '+7.4%', tendencia: 'sube', buena: true },
  { label: 'Por cobrar', valor: 'S/ 3,040', vs: 'Saldo pendiente de todas las matrículas', delta: '', tendencia: 'igual', buena: true },
  { label: 'Pagos vencidos', valor: 'S/ 859', vs: 'Cargos pasados de su fecha', delta: '', tendencia: 'igual', buena: false },
  { label: 'Tasa de cobranza', valor: '94.3%', vs: 'Recaudado sobre lo facturado', delta: '', tendencia: 'igual', buena: true },
  { label: 'Pensión promedio', valor: 'S/ 859', vs: 'Precio de los conceptos mensuales', delta: '', tendencia: 'igual', buena: true },
] })
export const useDirectorio = () => ({ ...listo, grupos: ['Alumnos', 'Profesores', 'Padres'].map((rol, i) => ({ rol, href: ['/alumnos', '/profesores', '/padres'][i], total: ['54', '8', '48'][i], resumen: ['matriculados', 'en planilla', 'apoderados'][i], delta: '', metaLabel: ['Aula', 'Especialidad', 'Pupilos'][i], cuentas: i === 0 ? cuentas.map(c => ({ id: c.id, nombre: c.nombre, avatarUrl: null, meta: c.detalle })) : [] })) })
export const puntos = ['Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'].map((etiqueta, i) => ({ mes: `2026-${String(i + 3).padStart(2, '0')}`, etiqueta, recaudado: 31000 + i * 2200, pendiente: 1800 + i * 120, vencido: i % 3 ? 400 : 900 }))
export const useRecaudacion = () => ({ ...listo, puntos })
export const useCatalogoTesoreria = () => ({ ...listo, medios: [], conceptos: [] })
export const usePanelTesoreria = () => ({ ...listo, recientes: [], pendientes: [], vencidos: [], comprobantes: [], conceptos: [], medios: [], becas: [], recaudacion: puntos })

// Hooks de secciones secundarias que montan los exploradores compartidos.
// Sus listas conservan la misma forma que los datos del panel.
const vacio = () => ({ ...listo, datos: [], aulas, cursos, cuentas, alumnos: [], docentes: [], asignaciones: [], bloques: [], periodos: [], notas: [], becas: [], pagos: [], cargos: [], medios: [], conceptos: [], filas: [], detalle: null, resumen: null, matriz: null, desglose: [], guardar: async () => {}, crear: async () => {}, editar: async () => {}, eliminar: async () => {} })
export const useCursosPanel = () => ({ ...vacio(), cursos })
export const useAccionesAsistencia = vacio
export const useAccionesAulas = vacio
export const useAccionesBecas = vacio
export const useAccionesCursos = vacio
export const useAccionesHorario = vacio
export const useAccionesPagos = vacio
export const useAjustesCobro = vacio
export const useAlumnosDeAula = vacio
export const useAlumnosSinAula = vacio
export const useAniosLectivos = () => ({ ...vacio(), anios: [], anio: null })
export const useAreas = () => ({ ...vacio(), areas: [
  { id: 'area-1', nombre: 'Matemática', codigoColor: '#2D6EF0', cursos: 1, orden: 1 },
  { id: 'area-2', nombre: 'Comunicación', codigoColor: '#E8710A', cursos: 1, orden: 2 },
  { id: 'area-3', nombre: 'Ciencia y Tecnología', codigoColor: '#188038', cursos: 1, orden: 3 },
] })
export const useAsignacionesDeAula = vacio
export const useAsignacionesDeCurso = vacio
export const useAsistenciaDeAula = vacio
export const useBecas = vacio
export const useChatsAuditadosDeCuenta = vacio
export const useDesgloseDeNotas = vacio
export const useDetalleCuenta = vacio
export const useDetalleNotasAlumno = vacio
export const useDocentes = vacio
export const useFichaAlumno = vacio
export const useHorarioDeAula = vacio
export const useMatrizNotas = vacio
export const useMensajesAuditados = vacio
export const useNotasBorrador = vacio
export const useNotasPorActividad = vacio
export const usePagosDeAlumno = vacio
export const usePerfilesDe = vacio
export const usePeriodos = vacio
