import PortalScreensCarousel from './PortalScreensCarousel'

const screens = [
  { image: 'cursos', title: 'Mis cursos', description: 'Encuentra tus clases, revisa tu avance y consulta las actividades de la semana.' },
  { image: 'foro', title: 'Foro del aula', description: 'Comparte ideas, plantea tus dudas y aprende junto a tus compañeros y docentes.' },
  { image: 'tareas', title: 'Mis tareas · Línea', description: 'Sigue pendientes, programadas, entregadas y vencidas en un solo recorrido.' },
  { image: 'tareas-final', title: 'Mis tareas · Entregas', description: 'Distingue las tareas entregadas y vencidas, y consulta tu nivel y grado.' },
  { image: 'tareas-tabla', title: 'Mis tareas · Tabla', description: 'Consulta tus entregas por semana y fecha de cierre.' },
  { image: 'notas', title: 'Mis notas', description: 'Consulta tus calificaciones por competencia y sigue tu progreso en cada curso.' },
  { image: 'horario', title: 'Mi horario', description: 'Planifica tu semana y encuentra tus clases, horarios y asistencia en un solo lugar.' },
  { image: 'mensajeria', title: 'Mensajería', description: 'Conversa con tus docentes y mantente al día con los mensajes de tu aula.' },
  { image: 'contenido', title: 'Contenido del curso', description: 'Accede a materiales de clase, tareas y evaluaciones organizados por bimestre.' },
  { image: 'nexa', title: 'Nexa, tu asistente de IA', description: 'Resuelve dudas y encuentra lo que necesitas dentro del portal con ayuda de Nexa.' },
]

export default function PortalAlumnosCarousel() {
  return <PortalScreensCarousel
    id="students-carousel"
    portal="alumnos"
    title={['Tu vida', 'escolar,', 'en un solo', 'lugar.']}
    description="Cursos, tareas, notas y tu comunidad. Todo lo que necesitas para aprender, en tu portal de alumnos."
    screens={screens}
  />
}
