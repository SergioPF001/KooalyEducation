/**
 * Formas de una evaluación mientras se rinde.
 *
 * Las preguntas vienen del backend (`useEvaluacion`); acá están las formas que
 * pinta la pantalla y el rótulo de cada tipo.
 *
 * Lo que **no** hay es cuál es la respuesta correcta: el servidor no la manda
 * mientras se rinde, y tenerla en el navegador sería regalarla a quien abra
 * las herramientas de desarrollo.
 */

/** Las tres formas de responder: marcar, escribir o adjuntar. */
import type { Archivo } from "@kooaly/api";

export type PreguntaTipo = "opcion" | "texto" | "archivo";

export type Opcion = {
  id: string;
  texto: string;
};

export type Pregunta = {
  id: string;
  tipo: PreguntaTipo;
  enunciado: string;
  /** Solo en `opcion`. */
  opciones?: Opcion[];
  /** Solo en `opcion`: si admite marcar más de una. */
  multiple?: boolean;
  /** El texto del enunciado bajo el título, si lo tiene. */
  ayuda?: string;
  /** Material del enunciado: imágenes o archivos para ver o descargar. */
  archivos?: Archivo[];
  /** Cuánto suma esta pregunta sobre el total de la evaluación. */
  puntaje: number;
};

export type Quiz = {
  /** La actividad; es lo que el portal conoce y con lo que abre el intento. */
  actividadId: string;
  /** Nombre de la evaluación, para el encabezado. */
  titulo: string;
  /** Tiempo total para resolverla, en segundos; nulo si no tiene cronómetro. */
  limiteSegundos: number | null;
  intentosMax: number;
  intentosUsados: number;
  /** Sobre cuánto se rinde: la suma de los puntajes de las preguntas. */
  puntajeTotal: number;
  preguntas: Pregunta[];
};

/** Rótulo del tipo de pregunta, el que va en la píldora del encabezado. */
export function rotuloTipo(pregunta: Pregunta): string {
  if (pregunta.tipo === "texto") return "Respuesta escrita";
  if (pregunta.tipo === "archivo") return "Adjuntar archivo";
  return pregunta.multiple ? "Opción múltiple" : "Opción única";
}
