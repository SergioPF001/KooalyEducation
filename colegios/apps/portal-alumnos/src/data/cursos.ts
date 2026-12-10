/**
 * Formas de los cursos del alumno.
 *
 * La lista sale de su matrícula (`useHorario`). Acá queda la forma mínima con
 * la que trabaja el rail lateral —cómo se llama y a dónde lleva— y las rutas
 * de cada clase.
 *
 * Toda dirección de un curso lleva identificadores, no nombres: el curso es su
 * asignación (`/clases/:asignacionId`) y cada pieza suya, la suya
 * (`…/leccion/:id`, `…/tarea/:id`). Un nombre puede repetirse o cambiar; el
 * identificador no, y además permite abrir directamente lo que se enlaza.
 */

export type CursoRail = {
  /** La asignación del curso: es el tramo de la URL, /clases/:id/… */
  id: string;
  titulo: string;
  area: string;
  /** Quién lo dicta; lo usan el listado de tareas y las tarjetas del inicio. */
  profesor: string;
  /**
   * Clase que el docente publicó y está transmitiendo ahora. Solo existe
   * mientras dura: es lo que pone en estado «en vivo» tanto la tarjeta del
   * inicio como la página del curso.
   */
  enVivo?: ClaseEnVivo;
};

export type ClaseEnVivo = {
  /** Franja de la clase, ya formateada: «14:00 – 15:30». */
  franja: string;
  /** Enlace de la reunión. Vacío mientras no lo publique el docente. */
  url: string;
};

/** Las piezas del curso que se abren por su cuenta, con su tramo de URL. */
export type TipoItem = "leccion" | "tarea" | "evaluacion" | "anuncio";

/** La página del curso; abre sola la primera lección pendiente. */
export const rutaCurso = (asignacionId: string) => `/clases/${asignacionId}`;

/** Una pieza concreta del curso: lo que se comparte, se recarga y se vuelve a abrir. */
export const rutaItem = (asignacionId: string, tipo: TipoItem, itemId: string) =>
  `/clases/${asignacionId}/${tipo}/${itemId}`;

/** Rendir una evaluación: pantalla aparte, sin el temario. */
export const rutaQuiz = (asignacionId: string, actividadId: string) =>
  `/clases/${asignacionId}/quiz/${actividadId}`;
