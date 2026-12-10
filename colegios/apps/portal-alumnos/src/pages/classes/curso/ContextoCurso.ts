import { useOutletContext } from "react-router-dom";
import type { CursoDetalle } from "../../../data/curso-detalle";

/**
 * Lo que la página del curso le da a la pieza que se abre a la derecha.
 *
 * El esquema se pide una vez, arriba, y cada visor lo lee de acá: cambiar de
 * lección no vuelve a pedir el temario, solo el cuerpo de la nueva.
 */
export interface ContextoCurso {
  curso: CursoDetalle;
  asignacionId: string;
  /** Aún no llegó el esquema: se sabe qué se abrió pero no cómo se llama. */
  cargandoEsquema: boolean;
  /** Vuelve a pedir el temario después de registrar una lección leída. */
  recargarTemario: () => void;
  /** Vuelve a pedir solo el índice de avisos: lo usa el aviso al marcarse leído. */
  recargarAnuncios: () => void;
}

export const useContextoCurso = () => useOutletContext<ContextoCurso>();
