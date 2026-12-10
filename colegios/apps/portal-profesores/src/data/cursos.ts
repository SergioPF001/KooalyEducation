// Color de acento por área. Sale de los tokens `--color-area-*` del sistema,
// así que sigue al tema claro/oscuro sin que las páginas tengan que hacer nada.
export const areaThemes: Record<string, { color: string }> = {
  DPCC: { color: 'var(--color-area-sociales)' },
  Matemáticas: { color: 'var(--color-area-matematicas)' },
  'Ciencias Sociales': { color: 'var(--color-area-sociales)' },
  Comunicación: { color: 'var(--color-area-comunicacion)' },
  Ciencias: { color: 'var(--color-area-ciencias)' },
  Inglés: { color: 'var(--color-area-comunicacion)' },
  Computación: { color: 'var(--color-area-computacion)' },
  Artes: { color: 'var(--color-area-artes)' },
}

export type Curso = {
  /** Id de la asignación —el curso en esta aula—: la clave que usa el portal. */
  id: string
  /** Id del curso del plan de estudios; lo pide editar su rúbrica de notas. */
  cursoId: string
  area: string
  categoria: string
  /** Clases de la pastilla de categoría en las cabeceras de los modales. */
  categoriaBg: string
  titulo: string
  progreso: number
  horario: string
  /** Cuántos alumnos hay matriculados. */
  matriculados: number
  /** Periodo lectivo en el que se dicta. */
  anio: number
}

/** Ruta canónica de un curso: el temario es su portada dentro del portal. */
export const rutaCurso = (id: string) => `/clases/${id}/material`

/** El temario del curso ya parado en una tarea o evaluación suya. */
export const rutaActividadEnCurso = (cursoId: string, actividadId: string) =>
  `${rutaCurso(cursoId)}?actividad=${encodeURIComponent(actividadId)}`

/** Un curso se da por terminado cuando su avance llega al 100 %. */
export const estaFinalizado = (curso: Curso) => curso.progreso >= 100
