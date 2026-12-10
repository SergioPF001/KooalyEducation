// Datos ficticios: las capturas públicas nunca usan una sesión ni una ficha real.
export const listo = { cargando: false, refrescando: false, error: null, recargar() {} };
export const useAhora = () => new Date();
export const usuario = { id: 'demo', nombres: 'Sofía', apellidos: 'Flores', email: 'sofia@colegio.example', avatarUrl: null, roles: ['alumno'] };
export const actor = { usuarioId: 'demo', alumnoId: 'demo-alumno', docenteId: null, apoderadoId: null, roles: ['alumno'], permisos: [] };
export const cuenta = { nombre: 'Sofía', apellido: 'Flores', nombreCompleto: 'Sofía Flores', iniciales: 'SF', email: usuario.email, avatar: null, tipoCuenta: 'Estudiante' };
export const cursos = [
  { id: 'matematica', titulo: 'Álgebra y Funciones', profesor: 'Lucía Ramírez Vega', area: 'Matemática', progreso: 84 },
  { id: 'comunicacion', titulo: 'Comunicación', profesor: 'Luis Mendoza', area: 'Comunicación', progreso: 64 },
  { id: 'ciencias', titulo: 'Ciencia y Tecnología', profesor: 'Daniela Rojas', area: 'Ciencia y Tecnología', progreso: 72 },
].map((c, i) => ({ ...c, estado: 'En cursada', anio: 2026, inscripcion: i, enVivo: null }));
export const asignaciones = cursos.map(c => ({ id: c.id, curso: c.titulo, area: c.area, docente: c.profesor }));
export const bloques = Array.from({ length: 5 }, (_, dia) => cursos.slice(0, 2).map((c, i) => ({
  id: `bloque-${dia}-${i}`, asignacionId: c.id, titulo: c.titulo, profesor: c.profesor,
  modalidad: 'Presencial', aula: '3.º de secundaria A', dia, inicio: 465 + i * 100, fin: 510 + i * 100,
  tipo: 'clase', color: i === 0 ? 'blue' : 'green',
}))).flat();
export const periodos = [{ id: 'periodo-1', numero: 1, nombre: 'I Bimestre', tipo: 'bimestre', iniciaEn: '2026-03-01', terminaEn: '2026-12-20' }];
export const notas = cursos.map((c, i) => ({ slug: c.id, curso: c.titulo, area: c.area, competencias: [
  { id: `competencia-${i}`, label: i === 0 ? 'Resuelve problemas de cantidad' : i === 1 ? 'Lee diversos tipos de textos' : 'Indaga mediante métodos científicos', tareas: false, criterios: [
    { id: `criterio-${i}-1`, label: i === 0 ? 'Traduce cantidades a expresiones numéricas' : 'Interpreta información y construye conocimientos', nota: 18 },
    { id: `criterio-${i}-2`, label: i === 0 ? 'Argumenta afirmaciones sobre relaciones numéricas' : 'Explica y comunica sus ideas', nota: 16 },
  ] },
] }));
export const oficiales = notas.map(c => ({ slug: c.slug, curso: c.curso, nota: 17, logro: 'AD' }));
export const actividades = [
  { id: 'tarea-1', dia: '10', mes: 'NOV', titulo: 'Práctica de funciones', curso: cursos[0].titulo, asignacionId: cursos[0].id, profesor: cursos[0].profesor, tipo: 'Tarea', estado: 'Pendiente', hora: '16:00', fecha: '2026-11-10', fechaHora: '2026-11-10T21:00:00Z', ruta: '/tareas', to: '/tareas' },
  { id: 'evaluacion-1', dia: '12', mes: 'NOV', titulo: 'Comprensión lectora', curso: cursos[1].titulo, asignacionId: cursos[1].id, profesor: cursos[1].profesor, tipo: 'Evaluación', estado: 'Programado', hora: '10:00', fecha: '2026-11-12', fechaHora: '2026-11-12T15:00:00Z', ruta: '/tareas', to: '/tareas' },
].map(a => ({ ...a, vence: a.fechaHora }));
export const perfil = { papel: 'alumno', nombres: 'Sofía', apellidos: 'Flores', email: usuario.email, fechaNacimiento: null, direccion: null, biografia: 'Me gusta aprender cosas nuevas y resolver problemas.', redes: {}, codigo: 'A000024', nivelEducativo: 'Secundaria', especialidad: null, ocupacion: null, distrito: null, pupilos: [] };
export const ficha = { ...perfil, grado: '3.º de secundaria', nivel: 'Secundaria', seccion: 'A', turno: 'Mañana', tutor: 'Lucía Ramírez Vega', apoderados: [] };
export const anuncio = {
  id: 'anuncio-nexa', titulo: '¡Hola! Soy Nexa tu asistente de IA personalizado',
  mensaje: 'Nexa te ayudará a aprender a cómo utilizar el portal estudiantil, pregúntale algo. Puedes utilizarla haciendo click en el icono en la barra de la izquierda.',
  imagenArchivoId: 'demo-nexa', botonTexto: 'Empezar ahora', botonUrl: '/nexa',
  fondoColor: '#c3d6fc', fondoTipo: 'degradado', soloImagen: false,
  imagenEscala: 1, imagenX: 0, imagenY: 0,
  descripcion: 'Nexa te ayudará a aprender a cómo utilizar el portal estudiantil, pregúntale algo. Puedes utilizarla haciendo click en el icono en la barra de la izquierda.',
  diseno: 'tarjeta', posicionImagen: 'izquierda', textoBoton: 'Empezar ahora', enlace: '/nexa',
  botonX: 0, botonY: 100, textoX: 0, textoY: 0, textoAncho: 100,
  imagenTam: 70, fondoIntensidad: 100, fondoAlcance: 100, fondoSuavidad: 100, fondoX: 100, fondoY: 50,
};

export const useCuenta = () => cuenta;
export const useFicha = () => ({ ...listo, datos: ficha, colegio: ficha });
export const useCursosInicio = () => ({ ...listo, cursos });
export const useActividades = () => ({ ...listo, actividades });
export const useHorario = () => ({ ...listo, bloques, cursos, asignaciones, cargandoAsignaciones: false });
export const useMiAulaForo = () => ({ ...listo, aulas: [{ id: 'aula-demo', nombre: '3.º de secundaria A' }] });
export const useNotas = () => ({ ...listo, notas: oficiales });
export const useNotasDetalle = () => ({ ...listo, cursos: notas, periodos, periodoActivo: periodos[0].id });
export const useRutaDeCurso = () => (slug: string) => `/clases/${slug}`;
export const useAsistencia = () => ({ ...listo, cursos: cursos.map(c => ({ curso: c.titulo, clases: 24, presentes: 22, tardanzas: 1, faltas: 1 })) });
export const useDiasAsistencia = () => ({ ...listo, dias: [] });
