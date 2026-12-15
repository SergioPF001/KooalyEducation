// Datos ficticios: las capturas públicas nunca usan una sesión ni una ficha real.
import { Sigma } from 'lucide-react';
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
const fechaFicticia = (dias: number, hora: number) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  fecha.setHours(hora, 0, 0, 0);
  return fecha;
};
const actividadFicticia = (id: string, titulo: string, indiceCurso: number, estado: string, dias: number, hora: number, tipo = 'Tarea calificada', nota?: number) => {
  const fecha = fechaFicticia(dias, hora);
  const curso = cursos[indiceCurso]!;
  return {
    id, titulo, curso: curso.titulo, asignacionId: curso.id, profesor: curso.profesor,
    tipo, estado, nota: nota ?? null,
    dia: String(fecha.getDate()), mes: fecha.toLocaleDateString('es-PE', { month: 'short' }).toUpperCase(),
    hora: `${String(hora).padStart(2, '0')}:00`,
    fecha: `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`,
    fechaHora: fecha.toISOString(), vence: fecha.toISOString(),
    ruta: '/tareas', to: '/tareas',
  };
};
export const actividades = [
  actividadFicticia('tarea-1', 'Práctica de funciones cuadráticas', 0, 'Por vencer', 1, 16),
  actividadFicticia('tarea-2', 'Informe sobre ecosistemas locales', 2, 'Pendiente', 3, 18, 'Tarea no calificada'),
  actividadFicticia('evaluacion-1', 'Comprensión lectora', 1, 'Programado', 5, 10, 'Evaluación'),
  actividadFicticia('tarea-3', 'Experimento de reacciones químicas', 2, 'Programado', 7, 15),
  actividadFicticia('tarea-4', 'Resolución de ecuaciones', 0, 'Entregado', -1, 16),
  actividadFicticia('tarea-5', 'Ensayo: narradores peruanos', 1, 'Calificado', -3, 11, 'Tarea calificada', 17),
  actividadFicticia('tarea-6', 'Guía de laboratorio', 2, 'Sin entregar', -2, 13),
  actividadFicticia('tarea-7', 'Problemas de proporcionalidad', 0, 'Sin entregar', -8, 17),
];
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
export const useNotas = () => ({ ...listo, notas: oficiales });
export const useNotasDetalle = () => ({ ...listo, cursos: notas, periodos, periodoActivo: periodos[0].id });
export const useRutaDeCurso = () => (slug: string) => `/clases/${slug}`;
export const useAsistencia = () => ({ ...listo, cursos: cursos.map(c => ({ curso: c.titulo, clases: 24, presentes: 22, tardanzas: 1, faltas: 1 })) });
export const useDiasAsistencia = () => ({ ...listo, dias: [] });

// Conversaciones y comunidad de muestra para las capturas públicas de /portales.
const profesor = { id: 'docente-1', nombre: 'Lucía Ramírez Vega', usuario: 'lucia', correo: 'lucia@colegio.example', rol: 'profesor', online: true, relacion: 'Tutora · Matemática' };
const mensajes = [
  { id: 'm1', autorId: 'docente-1', hora: '09:20', divisor: 'Hoy', texto: 'Hola, Sofía. Revisé tu práctica de funciones; vas muy bien.' },
  { id: 'm2', autorId: 'yo', hora: '09:24', texto: '¡Gracias, profesora! Voy a continuar con los ejercicios.' },
];
const conversacion = { id: 'chat-1', nombre: profesor.nombre, personaId: profesor.id, esGrupo: false, participantes: [profesor.id], hora: '09:24', mensajes, escribiendo: [], ultimoTexto: mensajes[1].texto };
export const useChat = () => ({ conversaciones: [conversacion], gente: [profesor], directorio: [profesor], activa: conversacion, activaId: conversacion.id, abrir() {}, enviar: async () => {}, adjuntos: [], adjuntar() {}, quitarAdjunto() {}, limpiarAdjuntos() {}, escribirA: async () => {}, silenciar() {}, archivar() {}, cargandoChats: false, cargandoHilo: false, error: null, recargar() {} });

const categoria = { id: 'matematica', nombre: 'Matemática', grupo: 'materia', clase: 'bg-area-matematicas-container text-area-matematicas', Icono: Sigma };
const post = { id: 'post-1', autor: 'Lucía Ramírez Vega', docente: true, hace: 'hace 2 h', titulo: 'Resolución de ecuaciones cuadráticas', categorias: ['Matemática'], cuerpo: 'Comparto una guía de ejercicios para practicar antes de la próxima clase. Si tienen dudas, pueden dejarlas aquí.', votos: 12, respuestas: [], publicado: 2, votado: false, fijado: true, puedoModerar: false };
export const useMiAulaForo = () => ({ ...listo, aulas: [{ aulaId: 'aula-demo', nombre: '3.º de secundaria A' }] });
export const useCategoriasForo = () => ({ ...listo, categorias: [categoria], materias: [categoria], tipos: [], idsDe: () => [categoria.id], estiloDe: () => categoria });
export const useForo = () => ({ ...listo, posts: [post, { ...post, id: 'post-2', autor: 'Sofía Flores', docente: false, hace: 'hace 5 h', titulo: 'Consulta sobre la tarea de ciencias', cuerpo: '¿Podemos usar ejemplos del laboratorio para la actividad?', votos: 4, fijado: false, publicado: 1 }] });
export const useAccionesForo = () => ({ votar: async () => {}, publicar: async () => {}, responder: async () => {}, fijar: async () => {}, eliminarPost: async () => {}, eliminarRespuesta: async () => {} });
