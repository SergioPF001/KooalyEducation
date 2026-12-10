/**
 * Identidad visual de cada área de estudio: su glifo y el par de colores
 * —trazo saturado sobre pastel del mismo matiz— con el que se rotula.
 *
 * Vive acá y no en cada página porque lo comparten el encabezado de las
 * tarjetas de notas y la cinta de cursos: el área se ve igual en los dos.
 */

import {
  BookOpen,
  Code2,
  FlaskConical,
  GraduationCap,
  Landmark,
  Palette,
  Sigma,
  type LucideIcon,
} from "lucide-react";

export type EstiloArea = {
  Icono: LucideIcon;
  /** Clases del glifo teñido con su fondo pastel. */
  clase: string;
};

const AREAS: Record<string, EstiloArea> = {
  Artes: { Icono: Palette, clase: "bg-area-artes-container text-area-artes" },
  Matemáticas: {
    Icono: Sigma,
    clase: "bg-area-matematicas-container text-area-matematicas",
  },
  Ciencias: {
    Icono: FlaskConical,
    clase: "bg-area-ciencias-container text-area-ciencias",
  },
  Computación: {
    Icono: Code2,
    clase: "bg-area-computacion-container text-area-computacion",
  },
  "Ciencias Sociales": {
    Icono: Landmark,
    clase: "bg-area-sociales-container text-area-sociales",
  },
  Comunicación: {
    Icono: BookOpen,
    clase: "bg-area-comunicacion-container text-area-comunicacion",
  },
};

/** Un área desconocida cae en gris, que es lo neutro del sistema. */
const NEUTRA: EstiloArea = {
  Icono: GraduationCap,
  clase: "bg-surface-container text-on-surface-variant",
};

/** Minúsculas y sin tildes: «Matemática» y «matematicas» se leen igual. */
const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Cómo se reconoce cada área por el comienzo de su nombre. El colegio usa los
 * nombres del currículo —«Matemática», «Arte y Cultura», «Ciencia y
 * Tecnología»— y no siempre los mismos que estas claves; sin esto, esas áreas
 * caían en gris. «Ciencias Sociales» va antes que «Ciencia» para que no se la
 * coma.
 */
const PREFIJOS: [string, string][] = [
  ["ciencias sociales", "Ciencias Sociales"],
  ["sociales", "Ciencias Sociales"],
  ["matem", "Matemáticas"],
  ["arte", "Artes"],
  ["ciencia", "Ciencias"],
  ["comput", "Computación"],
  ["comunic", "Comunicación"],
];

export const estiloArea = (area: string): EstiloArea => {
  if (AREAS[area]) return AREAS[area];
  const nombre = normalizar(area);
  const clave = PREFIJOS.find(([prefijo]) => nombre.startsWith(prefijo))?.[1];
  return (clave && AREAS[clave]) || NEUTRA;
};
