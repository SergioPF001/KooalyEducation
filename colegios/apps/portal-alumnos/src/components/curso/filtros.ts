import type { PiezaPlan } from "../../pages/classes/curso/plan";

/** «Contenido» reúne lo académico: material, tareas y evaluaciones; los
 * anuncios tienen su propia pestaña para no mezclarse con el recorrido. */
export const FILTROS = ["Contenido", "Tareas", "Evaluación", "Anuncios"] as const;
export type Filtro = (typeof FILTROS)[number];

/** Qué piezas deja pasar cada filtro. */
export const TIPO_DE_FILTRO: Record<Exclude<Filtro, "Contenido">, PiezaPlan["tipo"]> = {
  Tareas: "entrega",
  Evaluación: "evaluacion",
  Anuncios: "anuncio",
};

/** Lo que se dice cuando un filtro no deja ninguna pieza. */
export const SIN_PIEZAS: Record<Exclude<Filtro, "Contenido">, string> = {
  Tareas: "Este curso todavía no tiene tareas.",
  Evaluación: "Este curso todavía no tiene evaluaciones.",
  Anuncios: "El docente todavía no publicó anuncios.",
};
