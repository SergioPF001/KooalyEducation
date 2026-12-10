import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

export type Question = { question: string, answer: ReactNode }

const questions: Question[] = [
  {
    question: '¿Qué es Kooaly?',
    answer: <p>Kooaly es una plataforma educativa que reúne la gestión académica y administrativa de tu colegio en un solo lugar. Docentes, alumnos, padres y personal administrativo tienen cada uno su propio portal, con lo que necesitan para su día a día.</p>,
  },
  {
    question: '¿En qué me beneficia Kooaly?',
    answer: (
      <>
        <p>Ahorras tiempo en las tareas de todos los días y toda tu comunidad trabaja conectada:</p>
        <ul>
          <li><strong>Administración:</strong> gestiona pensiones, matrículas, cuentas, horarios, aulas y cursos.</li>
          <li><strong>Docentes:</strong> suben material, toman exámenes, registran notas, dictan clases virtuales y se comunican con los padres.</li>
          <li><strong>Alumnos:</strong> entregan tareas, revisan su horario y sus notas, repasan el material y se unen a clases virtuales.</li>
          <li><strong>Padres:</strong> siguen las notas y la asistencia de sus hijos, hablan con los docentes y pagan pensiones y matrículas en línea.</li>
        </ul>
      </>
    ),
  },
  {
    question: '¿Qué pasa con mi información si cancelo?',
    answer: <p>Tu información siempre es tuya. Al terminar tu contrato, en cualquier plan, te entregamos todos los datos de tus alumnos, docentes, padres y la información administrativa de tu colegio. Mientras uses Kooaly, tus datos están protegidos: nunca los compartimos ni los revisa personal no autorizado.</p>,
  },
  {
    question: '¿En qué plataformas está disponible Kooaly?',
    answer: <p>Kooaly funciona en la web desde cualquier navegador y tiene apps para Android e iOS, así tu comunidad puede usarlo desde la computadora o el celular.</p>,
  },
  {
    question: '¿Cómo puedo contactarlos?',
    answer: <p>Escríbenos por WhatsApp, Facebook o Instagram, o llámanos al <a href="tel:+51955248473">+51 955 248 473</a> de 8:00 a. m. a 10:00 p. m. ¡Te ayudamos a llevar Kooaly a tu colegio!</p>,
  },
]

export default function FrequentQuestions({ items = questions, id = 'preguntas', cards = false, initiallyOpen = 0 }: {
  items?: Question[]
  id?: string
  cards?: boolean
  initiallyOpen?: number
} = {}) {
  const [open, setOpen] = useState(initiallyOpen)

  return (
    <section className={`questions-section${cards ? ' questions-section--cards' : ''}`} id={id} aria-labelledby={`${id}-heading`}>
      <div className="questions-inner">
        <h2 id={`${id}-heading`}>Preguntas frecuentes</h2>
        <div className="questions-list">
          {items.map((item, index) => {
            const expanded = open === index
            return (
              <div className={`questions-item${expanded ? ' is-open' : ''}`} key={item.question}>
                <h3>
                  <button type="button" className="questions-trigger" id={`${id}-trigger-${index}`} aria-expanded={expanded} aria-controls={`${id}-panel-${index}`} onClick={() => setOpen(expanded ? -1 : index)}>
                    {item.question}
                    <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </h3>
                <div className="questions-panel" id={`${id}-panel-${index}`} role="region" aria-labelledby={`${id}-trigger-${index}`} inert={!expanded} aria-hidden={!expanded}>
                  <div className="questions-answer">
                    <div className="questions-answer-body">{item.answer}</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
