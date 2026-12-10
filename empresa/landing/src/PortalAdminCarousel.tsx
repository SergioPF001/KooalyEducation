import PortalScreensCarousel from './PortalScreensCarousel'

const screens = [
  { image: 'inicio', title: 'Resumen del colegio', description: 'Consulta los indicadores de aulas, usuarios y tesorería para tener una visión general de tu institución.' },
  { image: 'aulas', title: 'Gestión de aulas', description: 'Organiza los salones por nivel, revisa su ocupación y consulta los tutores y estudiantes de cada aula.' },
  { image: 'cursos', title: 'Gestión de cursos', description: 'Administra la oferta académica, sus docentes y el avance de los cursos durante el año escolar.' },
  { image: 'cuentas', title: 'Cuentas y accesos', description: 'Gestiona las cuentas de estudiantes, docentes, familias y administración desde un mismo espacio.' },
  { image: 'libretas', title: 'Notas y libretas', description: 'Revisa el progreso académico y descarga las boletas de notas por estudiante o para todo el salón.' },
  { image: 'asistencia', title: 'Control de asistencia', description: 'Consulta el calendario de asistencia, tardanzas y faltas de cada estudiante, con acceso a sus códigos QR.' },
  { image: 'resenas', title: 'Reseñas de docentes', description: 'Conoce las opiniones anónimas de los estudiantes y encuentra oportunidades para mejorar la enseñanza.' },
  { image: 'pagos', title: 'Tesorería y pagos', description: 'Sigue la recaudación del colegio, registra pagos y revisa los montos pendientes y vencidos.' },
  { image: 'reportes', title: 'Reportes de pagos', description: 'Consulta el historial de cada estudiante y exporta la información que necesitas para dar seguimiento a los cobros.' },
  { image: 'anuncios', title: 'Anuncios del colegio', description: 'Publica novedades y avisos que se muestran en los portales de alumnos, docentes y familias.' },
  { image: 'mensajeria', title: 'Comunicación institucional', description: 'Encuentra los contactos de tu comunidad y consulta las conversaciones de cada cuenta con el colegio.' },
  { image: 'configuracion', title: 'Configuración institucional', description: 'Personaliza la identidad del colegio, los periodos académicos y las opciones de gestión desde un solo panel.' },
]

export default function PortalAdminCarousel() {
  return <PortalScreensCarousel
    id="admin-carousel"
    portal="administracion"
    title={['Tu colegio,', 'conectado', 'y bajo', 'control.']}
    description="Organiza la gestión académica, la tesorería y la comunicación de tu institución desde el portal de administración."
    screens={screens}
    reversed
  />
}
