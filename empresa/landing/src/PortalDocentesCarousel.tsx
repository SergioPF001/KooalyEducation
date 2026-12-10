import PortalScreensCarousel from './PortalScreensCarousel'

const screens = [
  { image: 'clases', title: 'Mis clases', description: 'Encuentra tus cursos y revisa el avance de tus clases y las actividades de la semana.' },
  { image: 'actividades', title: 'Actividades', description: 'Organiza las tareas y evaluaciones de tus cursos e identifica las entregas pendientes de calificar.' },
  { image: 'calificaciones', title: 'Calificaciones', description: 'Registra notas por competencia y criterio, con promedios que se calculan automáticamente.' },
  { image: 'horario', title: 'Mi horario', description: 'Consulta tus clases de la semana y organiza tu jornada por curso, aula y horario.' },
  { image: 'mensajeria', title: 'Mensajería', description: 'Mantén una comunicación cercana con estudiantes y familias desde un mismo espacio.' },
  { image: 'foro', title: 'Foro del aula', description: 'Publica avisos, responde dudas y acompaña las conversaciones de tu comunidad educativa.' },
  { image: 'materiales', title: 'Materiales de clase', description: 'Organiza el contenido por bimestre y comparte documentos, videos y enlaces con tus estudiantes.' },
  { image: 'correccion', title: 'Revisión de entregas', description: 'Revisa los trabajos, asigna una nota y deja comentarios para orientar el aprendizaje.' },
]

export default function PortalDocentesCarousel() {
  return <PortalScreensCarousel
    id="teachers-carousel"
    portal="docentes"
    title={['Más tiempo', 'para', 'enseñar', 'mejor.']}
    description="Planifica tus clases, comparte materiales y acompaña a cada estudiante desde tu portal de docentes."
    screens={screens}
    reversed
  />
}
