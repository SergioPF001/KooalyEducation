/**
 * Formas de la página de un curso: el plan de módulos con sus lecciones, las
 * pre-entregas intercaladas y el cuerpo de la lección que se lee a la derecha.
 *
 * Solo las formas. El curso lo arma `datos/curso.ts` con el temario y las
 * actividades que devuelve el backend; el plan de ejemplo que vivía acá se
 * retiró cuando dejó de usarlo nadie.
 */

export type LeccionEstado = "completada" | "actual" | "pendiente";

/**
 * Bloques con los que se compone el cuerpo de una lección.
 *
 * El cuerpo es una **secuencia**: el docente decide en qué orden van, y el
 * lector los pinta tal cual —un párrafo, una separata, otro párrafo, una
 * imagen—. Nada se agrupa por tipo al final; hacerlo rompía la lectura que el
 * docente compuso.
 */
export type BloqueContenido =
  /** Con `html`, el texto ya es el HTML saneado que escribió el editor; sin
      esa marca es texto plano de antes, y se detectan enlaces a mano. */
  | { tipo: "parrafo"; texto: string; html?: boolean }
  | { tipo: "subtitulo"; texto: string }
  | { tipo: "lista"; items: string[] }
  /** Una imagen del almacén; `alt` describe qué se ve y `pie` la comenta. */
  | { tipo: "imagen"; archivoId?: string; alt: string; pie?: string }
  /** Un adjunto del almacén: el lector lo abre con la vista previa. */
  | { tipo: "archivo"; id: string; archivoId: string; nombre: string; peso: string }
  | { tipo: "enlace"; url: string; titulo: string }
  | { tipo: "video"; url: string; titulo: string };

export type Leccion = {
  id: string;
  titulo: string;
  estado: LeccionEstado;
  /** Rótulo que corona el lector: «Unidad 2 · …». */
  unidad: string;
  contenido: BloqueContenido[];
};

export type Podcast = {
  episodio: string;
  titulo: string;
};

export type Modulo = {
  id: string;
  numero: number;
  titulo: string;
  lecciones: Leccion[];
  podcast?: Podcast;
};

export type Entrega = {
  id: string;
  /** Qué clase de tarea es; también es el nombre que lleva en el temario. */
  tipo: EntregaTipo;
  /** Nombre corto, el del temario. */
  titulo: string;
  /** Encabezado del lector, con el tema del módulo al que pertenece. */
  tituloLargo: string;
  estado: EntregaEstado;
  disponibilidad: string;
  /** Consigna del ejercicio, con los mismos bloques que una lección. */
  consigna: BloqueContenido[];
  /** Solo existe cuando la entrega está corregida. */
  nota?: Nota;
  /** Lo que se mandó; solo existe una vez entregada. */
  entregado?: Entregado;
  /** Con qué se corrige. Los pesos suman 100. */
  criterios: CriterioEvaluacion[];
  /** Porcentaje mínimo para dar la entrega por aprobada. */
  minimoAprobacion: number;
  /** Fecha límite original, para la tarjeta informativa. */
  cierraEn: string | null;
  intentosMax: number;
  intentosUsados: number;
};

/** Un criterio de la rúbrica, con lo que pesa en la nota final. */
export type CriterioEvaluacion = {
  titulo: string;
  descripcion: string;
  /** Peso en la nota final, en porcentaje. */
  peso: number;
  cumplido?: boolean;
};

/** Contenido enviado por el alumno, para poder repasarlo después. */
export type Entregado = {
  texto: string;
  archivos: ArchivoEntregado[];
  /** Cuándo se envió, ya formateado. */
  fecha: string;
};

export type ArchivoEntregado = {
  nombre: string;
  /** Tamaño en bytes. */
  peso: number;
  /**
   * Identificador del archivo en el almacén.
   *
   * No una dirección: el contenido se sirve con la sesión puesta y un enlace
   * normal no lleva la cabecera del token, así que la descarga la hace el
   * cliente de la API y no el navegador por su cuenta. Sin identificador
   * —un archivo que se borró— el botón queda inactivo.
   */
  id?: string;
};

/**
 * Recorrido de una entrega:
 * `No habilitada` → todavía no abrió.
 * `Pendiente` → abierta y sin entregar: se puede entregar ahora mismo.
 * `Sin entregar` → el plazo venció y nunca se entregó; ya no se puede. Solo el
 *   docente puede reabrirla, moviendo la fecha de cierre.
 * `Entregada` → enviada; el formulario queda cerrado y la nota no se ve.
 * `Corregida` → revisada; recién acá aparece la calificación.
 */
/** Las dos formas de tarea que cierran un módulo. */
export type EntregaTipo = "Tarea calificada" | "Tarea no calificada";

export type EntregaEstado =
  | "No habilitada"
  | "Pendiente"
  | "Sin entregar"
  | "Entregada"
  | "Corregida";

export type Nota = {
  valor: number;
  sobre: number;
  comentario?: string;
};

/**
 * La evaluación cierra el módulo. No se lee: se rinde, así que vive fuera del
 * temario del módulo, como tarjeta propia igual que la pre-entrega.
 */
export type Evaluacion = {
  id: string;
  /** Nombre corto, el del temario. */
  titulo: string;
  /** Encabezado del lector, con el tema del módulo. */
  tituloLargo: string;
  estado: EvaluacionEstado;
  /** Línea de apoyo de la tarjeta: disponibilidad o resultado. */
  detalle: string;
  /** Solo existe cuando ya fue calificada. */
  resultado?: ResultadoQuiz;
  /** Nota vigesimal registrada por el docente. */
  nota?: number | null;
  /** Intentos configurados y consumidos por el alumno. */
  intentosMax: number;
  intentosUsados: number;
  /** La ventana de la evaluación está abierta en este momento. */
  disponible: boolean;
};

/**
 * `Rendida` es «la hiciste y espera corrección»; `Aprobada`, «ya tiene nota».
 * Sin el estado intermedio, una evaluación recién rendida seguía apareciendo
 * como pendiente y el alumno no sabía si le había llegado.
 */
export type EvaluacionEstado =
  | "No habilitada"
  | "Pendiente"
  | "Rendida"
  | "Aprobada";

/** El aviso tal como lo lista el temario; el texto llega al abrirlo. */
export type Anuncio = {
  id: string;
  titulo: string;
  fecha: string;
  leido: boolean;
};

/** Corrección de una evaluación; solo existe una vez calificada. */
export type ResultadoQuiz = {
  correctas: number;
  incorrectas: number;
  porcentaje: number;
  aprobada: boolean;
  /** Qué se erró y por qué; alimenta la revisión de conceptos. */
  revision: RevisionIncorrecta[];
};

/** Una pregunta fallada, con lo que se marcó y la explicación del concepto. */
export type RevisionIncorrecta = {
  enunciado: string;
  /** La opción elegida, tal como se mostró: «A. Verdadero». */
  elegida: string;
  explicacion: string;
};

/** Módulo, su evaluación y su pre-entrega, en el orden en que se cursan. */
export type ItemPlan =
  | { tipo: "modulo"; modulo: Modulo }
  | { tipo: "evaluacion"; evaluacion: Evaluacion; unidadId: string | null }
  | { tipo: "entrega"; entrega: Entrega; unidadId: string | null }
  | { tipo: "anuncio"; anuncio: Anuncio; unidadId: string | null };

export type CursoDetalle = {
  /** Identificador de la asignación: es el que lleva la dirección del curso. */
  id: string;
  titulo: string;
  progreso: number;
  plan: ItemPlan[];
};
