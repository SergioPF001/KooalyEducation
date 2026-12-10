import { BookOpen, ClipboardList, GraduationCap, MessagesSquare, ShieldCheck, Sparkles } from 'lucide-react'
import './portales-highlights.css'

const highlights = [
  {
    icon: ClipboardList,
    title: 'Tareas y evaluaciones en orden',
    description: 'Publica actividades, define fechas y recibe entregas en un solo lugar. Cada estudiante sabe qué hacer y cuándo presentarlo.',
  },
  {
    icon: GraduationCap,
    title: 'Notas y asistencia al día',
    description: 'Consulta calificaciones y asistencia para acompañar el progreso de cada estudiante y detectar dónde necesita más apoyo.',
  },
  {
    icon: BookOpen,
    title: 'El aprendizaje continúa fuera del aula',
    description: 'Reúne materiales, cursos y foros en un espacio accesible. Tus estudiantes pueden repasar y participar desde donde estén.',
  },
  {
    icon: Sparkles,
    title: 'Nexa: IA para acompañar el aprendizaje',
    description: 'Un asistente de inteligencia artificial dentro del portal para resolver dudas y orientar a los estudiantes en sus cursos y tareas.',
  },
  {
    icon: MessagesSquare,
    title: 'Familias y docentes más cerca',
    description: 'Comparte anuncios y conversa con tu comunidad. Las familias siguen la vida escolar y acompañan a sus hijos con información a mano.',
  },
  {
    icon: ShieldCheck,
    title: 'Un espacio para cada rol',
    description: 'Estudiantes, docentes, familias y administración acceden a las herramientas que les corresponden, con permisos según su función.',
  },
]

export default function PortalesHighlights() {
  return (
    <section className="portals-highlights" aria-labelledby="portals-highlights-title">
      <h2 id="portals-highlights-title">Todo lo que tu comunidad necesita para aprender.</h2>
      <div className="portals-highlights-grid">
        {highlights.map(({ icon: Icon, title, description }) => (
          <article className="portals-highlight" key={title}>
            <Icon className="portals-highlight-icon" size={44} strokeWidth={1.8} aria-hidden="true" />
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
