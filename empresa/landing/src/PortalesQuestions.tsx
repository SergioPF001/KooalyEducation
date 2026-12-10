import FrequentQuestions, { type Question } from './FrequentQuestions'
import './portales-questions.css'

const questions: Question[] = [
  {
    question: '¿Qué es Kooaly?',
    answer: <p>Kooaly es una plataforma educativa que conecta a toda tu comunidad en un solo lugar. Reúne la gestión académica, administrativa y la comunicación del colegio, con un portal para alumnos, docentes, padres y administración.</p>,
  },
  {
    question: '¿En qué puede ayudar a mi colegio?',
    answer: <p>Te ayuda a ahorrar tiempo y a mantener la información organizada. Tu equipo puede gestionar cursos, aulas, notas, asistencia y pagos, mientras los docentes acompañan el aprendizaje y las familias se mantienen al tanto de la vida escolar de sus hijos.</p>,
  },
  {
    question: '¿Cuánto es el costo mensual?',
    answer: <p>El plan Mensual cuesta <strong>S/ 400 al mes</strong>. También ofrecemos un plan Anual de <strong>S/ 4,000 al año</strong>, equivalente a S/ 333.33 mensuales, y un plan Personalizado según las necesidades de tu institución. Puedes comparar lo que incluye cada uno en <a href="/#planes">nuestros planes</a>.</p>,
  },
  {
    question: '¿Qué funciones tiene Kooaly?',
    answer: <p>Kooaly incluye gestión de aulas, cursos y cuentas; materiales de clase, tareas y evaluaciones; calificaciones y libretas; horarios y asistencia; pensiones, pagos y reportes; anuncios, foros y mensajería. Además, cuenta con Nexa, nuestro asistente de inteligencia artificial para orientar a tu comunidad dentro del portal.</p>,
  },
  {
    question: '¿Realizan capacitaciones de uso?',
    answer: <p>Sí. Brindamos capacitaciones a los docentes y al personal administrativo para que aprendan a utilizar Kooaly en su día a día. Las sesiones pueden ser presenciales o virtuales, coordinadas con tu institución.</p>,
  },
  {
    question: '¿Qué necesito para contratarlos?',
    answer: <><p>Debes ser director general o ejecutivo de la institución. Contar con un dominio y correos institucionales es opcional para contratar Kooaly.</p><p>Si aún no cuentas con ellos, podemos orientarte con la configuración y con la solicitud de <a href="https://edu.google.com/workspace-for-education/editions/education-fundamentals/" target="_blank" rel="noopener noreferrer">Google Workspace for Education Fundamentals</a>, gratuito para las instituciones educativas que cumplen los requisitos de Google. El dominio se gestiona por separado.</p></>,
  },
  {
    question: '¿Cómo puedo contactarlos?',
    answer: <p>Puedes llamarnos al <a href="tel:+51955248473">+51 955 248 473</a> o escribirnos por <a href="https://wa.me/51955248473" target="_blank" rel="noopener noreferrer">WhatsApp al mismo número</a>. Te atendemos de <strong>8:00 a. m. a 10:00 p. m.</strong> para resolver tus dudas y ayudarte a llevar Kooaly a tu colegio.</p>,
  },
]

export default function PortalesQuestions() {
  return <FrequentQuestions items={questions} id="preguntas-portales" cards initiallyOpen={-1} />
}
