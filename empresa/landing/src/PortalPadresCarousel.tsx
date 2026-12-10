import PortalScreensCarousel from './PortalScreensCarousel'

const screens = [
  { image: 'cursos', title: 'Cursos de tus hijos', description: 'Conoce sus cursos, docentes y avance desde un espacio pensado para acompañar su aprendizaje.' },
  { image: 'notas', title: 'Notas y progreso', description: 'Consulta las calificaciones por curso y competencia y sigue su desempeño durante cada bimestre.' },
  { image: 'horario', title: 'Horario y asistencia', description: 'Revisa las clases de la semana y mantente al tanto de la asistencia de tus hijos.' },
  { image: 'pagos', title: 'Pensiones y pagos', description: 'Consulta los montos pendientes, próximos vencimientos y el historial de pagos del año escolar.' },
  { image: 'mensajeria', title: 'Comunicación con docentes', description: 'Conversa directamente con sus profesores para resolver dudas y acompañar su vida escolar.' },
]

export default function PortalPadresCarousel() {
  return <PortalScreensCarousel
    id="parents-carousel"
    portal="padres"
    title={['Más cerca', 'de su', 'vida', 'escolar.']}
    description="Acompaña a tus hijos en cada etapa. Notas, horarios, pagos y comunicación con sus docentes desde tu portal de padres."
    screens={screens}
  />
}
