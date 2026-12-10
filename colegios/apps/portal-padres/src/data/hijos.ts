/**
 * Forma de los estudiantes a cargo del apoderado.
 *
 * El portal entero se lee «desde» un hijo: el selector de la barra superior
 * fija cuál, y las páginas piden el que esté activo. La lista la trae
 * `usePupilos`; aquí solo vive el tipo que ambos comparten.
 */

/**
 * El identificador del alumno, tal como lo devuelve el backend.
 *
 * Era una unión de literales cuando la lista estaba escrita a mano; ahora son
 * UUID y el tipo tiene que admitirlos.
 */
export type HijoId = string;

export type Hijo = {
  id: HijoId;
  nombre: string;
  /** Grado y sección, tal como los rotula el colegio. */
  grado: string;
  /** Nivel abreviado para el rótulo compacto de la barra. */
  nivel: string;
  avatar: string;
  codigo: string;
  /** Nulos si el alumno no tiene matrícula activa este año. */
  matriculaId: string | null;
  aulaId: string | null;
};

/**
 * El hijo activo dentro de una lista dada; si el id no está, cae en el primero.
 *
 * Recibe la lista en vez de leerla de aquí: ahora llega por red y no existe
 * cuando este módulo se evalúa.
 */
export const buscarHijo = (hijos: Hijo[], id: HijoId | null) =>
  hijos.find((h) => h.id === id) ?? hijos[0] ?? null;
