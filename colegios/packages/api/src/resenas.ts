import type { CriterioResena } from './tipos'

/**
 * Los siete aspectos de la reseña a un docente, en el orden del formulario.
 *
 * `pregunta` es lo que lee el alumno; `titulo`, el rótulo corto con que
 * administración ve los promedios. Viven acá porque los usan los dos lados.
 */
export const CRITERIOS_RESENA: readonly {
  clave: CriterioResena
  titulo: string
  pregunta: string
}[] = [
  { clave: 'dominio', titulo: 'Dominio del tema', pregunta: '¿Qué tanto domina los temas del curso?' },
  { clave: 'claridad', titulo: 'Claridad al explicar', pregunta: '¿Explica de forma clara y se le entiende?' },
  {
    clave: 'metodologia',
    titulo: 'Metodología de enseñanza',
    pregunta: '¿Sus clases son dinámicas y te ayudan a aprender?',
  },
  { clave: 'trato', titulo: 'Trato y respeto', pregunta: '¿Te trata con respeto y te escucha?' },
  {
    clave: 'organizacion',
    titulo: 'Puntualidad y organización',
    pregunta: '¿Es puntual y organiza bien sus clases y tareas?',
  },
  {
    clave: 'evaluacion',
    titulo: 'Evaluación y retroalimentación',
    pregunta: '¿Evalúa con justicia y te explica cómo mejorar?',
  },
  { clave: 'general', titulo: 'Valoración general', pregunta: 'En general, ¿cómo calificas a tu docente?' },
]

/** Tono de un porcentaje de satisfacción: verde, ámbar o rojo. */
export function tonoSatisfaccion(porcentaje: number | null): 'bueno' | 'regular' | 'bajo' | 'sin-datos' {
  if (porcentaje === null) return 'sin-datos'
  if (porcentaje >= 80) return 'bueno'
  if (porcentaje >= 60) return 'regular'
  return 'bajo'
}
