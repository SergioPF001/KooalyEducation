/**
 * Formas y estilos del foro de la comunidad.
 *
 * Las categorías, los hilos y los votos viven en el backend. Lo que queda acá
 * es cómo se pinta cada categoría —su glifo y su pastel—, que es una decisión
 * de interfaz y no un dato: guardar nombres de clase de Tailwind en la base de
 * datos ataría el esquema al tema visual de este portal.
 *
 * El estilo se busca por **nombre**, que es lo que traen los hilos y lo que la
 * base tiene declarado único. Una categoría que el colegio agregue sin estilo
 * propio cae en el genérico en vez de desaparecer del filtro.
 */

import { recurso } from "@kooaly/api"
import {
  Atom,
  Backpack,
  BookMarked,
  BookOpen,
  Brain,
  Braces,
  Briefcase,
  CalendarDays,
  ChartColumn,
  CircleHelp,
  ClipboardList,
  Coffee,
  Compass,
  Dumbbell,
  Feather,
  FlaskConical,
  Gem,
  Globe,
  Hammer,
  Landmark,
  Languages,
  Leaf,
  Lightbulb,
  Megaphone,
  MessageSquare,
  Music,
  NotebookPen,
  Package,
  Palette,
  PenTool,
  Puzzle,
  Rocket,
  Shapes,
  Sigma,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

/** Glifo y pastel con que se pinta una categoría. Es interfaz, no dato. */
export type EstiloCategoria = {
  Icono: LucideIcon;
  /** Pastel de fondo con el tinte del glifo y del rótulo, como las áreas. */
  clase: string;
};

/** Una categoría del foro, ya lista para pintarse. */
export type CategoriaForo = EstiloCategoria & {
  /** El identificador del backend; es lo que viaja al publicar un hilo. */
  id: string;
  nombre: string;
  /**
   * En qué apartado del filtro entra: la materia del colegio a la que
   * pertenece el post, o de qué clase de hilo se trata.
   */
  grupo: "materia" | "tipo";
};

/* ────────────────────────────────────────────────────────────
   Cómo se pinta cada categoría.

   Las categorías las crea el colegio y pueden llamarse como
   quiera —«Física», «Matemática», «Aviso»—, así que el estilo no
   sale de una tabla de nombres fijos: esa tabla no reconocía a
   ninguna y las pintaba a todas en el gris genérico.

   · Las materias llevan cada una un pastel distinto: el color
     sale de su posición en el catálogo, así dos materias nunca
     comparten color mientras alcance la paleta.
   · Los tipos de hilo van todos en gris, sin fondo: dicen de qué
     clase es el hilo, no a qué materia pertenece.
   · El icono se elige por el nombre —física, un átomo; duda, un
     signo de pregunta—, y si no se reconoce, sale de una lista de
     repuesto también por posición, para que no se repita.
   ──────────────────────────────────────────────────────────── */

/** Los pasteles de las materias, en el orden en que se reparten. */
const PASTELES = [
  "bg-info-container text-on-info-container",
  "bg-area-matematicas-container text-area-matematicas",
  "bg-area-ciencias-container text-area-ciencias",
  "bg-area-comunicacion-container text-area-comunicacion",
  "bg-area-sociales-container text-area-sociales",
  "bg-area-artes-container text-area-artes",
  "bg-area-computacion-container text-area-computacion",
];

/** Los tipos de hilo: gris y sin fondo. */
const GRIS = "bg-transparent text-on-surface-variant";

/** Sin acentos ni mayúsculas, para reconocer «Matemática» y «matematicas». */
const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const ICONOS_MATERIA: [RegExp, LucideIcon][] = [
  [/fisica|mecanica/, Atom],
  [/matemat|algebra|aritmet|geometr|calculo|trigonom/, Sigma],
  [/quimic/, FlaskConical],
  [/biolog|ciencia|natural|ambient/, Leaf],
  [/histor|social|civic|ciudadan/, Landmark],
  [/geograf/, Globe],
  [/comunic|lengua|literat|lectura|redacc/, BookOpen],
  [/ingles|idioma|frances|portugues/, Languages],
  [/arte|dibujo|visual|pintura/, Palette],
  [/music/, Music],
  [/deport|educacion fisica/, Dumbbell],
  [/comput|program|tecnolog|informat|robot/, Braces],
  [/data|dato|estadist/, ChartColumn],
  [/ux|diseno/, PenTool],
  [/\bia\b|inteligencia/, Sparkles],
  [/marketing/, Megaphone],
  [/producto/, Package],
  [/filosof|psicolog/, Brain],
];

const ICONOS_TIPO: [RegExp, LucideIcon][] = [
  [/duda|pregunta|consulta/, CircleHelp],
  [/aviso|anuncio|comunicado/, Megaphone],
  [/proyecto/, Hammer],
  [/carrera|empleo|trabajo/, Briefcase],
  [/off|charla|general|social/, Coffee],
  [/tarea|entrega/, ClipboardList],
  [/examen|evaluac|prueba/, NotebookPen],
  [/recurso|apunte|material/, BookMarked],
  [/evento|fecha/, CalendarDays],
  [/vida|escolar/, Backpack],
];

/** Iconos de repuesto para los nombres que no se reconocen. */
const REPUESTO: LucideIcon[] = [Shapes, Compass, Lightbulb, Puzzle, Rocket, Target, Gem, Feather];

/**
 * Cómo se pinta una categoría. `indice` es su posición dentro de su grupo en
 * el catálogo: decide el pastel de una materia y el icono de repuesto.
 */
export function estiloDeCategoria(
  nombre: string,
  grupo: "materia" | "tipo",
  indice = 0,
): EstiloCategoria {
  const clave = normalizar(nombre);
  const tabla = grupo === "materia" ? ICONOS_MATERIA : ICONOS_TIPO;
  const Icono =
    tabla.find(([patron]) => patron.test(clave))?.[1] ??
    REPUESTO[indice % REPUESTO.length];

  return {
    Icono,
    clase: grupo === "materia" ? PASTELES[indice % PASTELES.length] : GRIS,
  };
}

/** Lo que se pinta cuando el nombre no está en el catálogo. */
export const ESTILO_GENERICO: EstiloCategoria = {
  Icono: MessageSquare,
  clase: GRIS,
};

export type RespuestaForo = {
  id: string;
  autor: string;
  /** Quien escribe es docente; lo decide el servidor. */
  docente?: boolean;
  /** Antigüedad ya formateada: el mock no maneja fechas reales. */
  hace: string;
  cuerpo: string;
  votos: number;
  /** Si quien mira ya votó; lo decide el servidor, no el navegador. */
  votado?: boolean;
  /** La respuesta a la que contesta; sin ella, contesta al tema. */
  respondeAId?: string | null;
};

export type PostForo = {
  id: string;
  autor: string;
  /** Quien escribe es docente; lo decide el servidor. */
  docente?: boolean;
  hace: string;
  titulo: string;
  /** Ids de `categoriasForo`; la primera es la que encabeza las etiquetas. */
  categorias: string[];
  cuerpo: string;
  votos: number;
  respuestas: RespuestaForo[];
  /**
   * Orden de publicación. Es un contador, no una fecha: alcanza para ordenar
   * por «más recientes».
   */
  publicado: number;
  /** Si quien mira ya votó; lo decide el servidor, no el navegador. */
  votado?: boolean;
  /** Fijado por el tutor: va primero, con fondo de color. */
  fijado?: boolean;
  /** Quien mira es el tutor del aula y puede fijar o borrar. */
  puedoModerar?: boolean;
};

/**
 * El voto y la publicación los resuelve el servidor.
 *
 * Antes vivían aquí, sobre un `Set` en memoria: el contador subía en la
 * pantalla y se perdía al recargar, y dos personas nunca veían lo mismo. Lo
 * que queda en este archivo son las categorías y los tipos, que sí son
 * decisión de interfaz.
 */

/** Presentación de la comunidad, en la tarjeta de la columna derecha. */
export const comunidad = {
  titulo: "Comunidad Kooaly",
  descripcion:
    "Espacio para estudiantes y docentes. Compartí dudas, proyectos y recursos con toda la comunidad.",
  portada: recurso('/foro-comunidad.jpg'),
};

export const normasComunidad: { titulo: string; detalle: string }[] = [
  {
    titulo: "Respeto y buena onda",
    detalle:
      "Se discute la idea, nunca a la persona. Nada de agresiones, burlas ni comentarios discriminatorios.",
  },
  {
    titulo: "Contenido relevante",
    detalle:
      "Publicá cosas que le sirvan a la comunidad: dudas de cursada, recursos, proyectos y experiencias.",
  },
  {
    titulo: "Títulos claros",
    detalle:
      "Un buen título dice de qué se trata el post. Ayuda a que te respondan antes y a que otros lo encuentren.",
  },
  {
    titulo: "No compartir soluciones de exámenes",
    detalle:
      "Podés explicar cómo pensar un ejercicio, pero no publicar la resolución de una evaluación en curso.",
  },
  {
    titulo: "Un tema por post",
    detalle:
      "Si tenés varias consultas, abrí un post para cada una. Así cada hilo se mantiene ordenado.",
  },
];
