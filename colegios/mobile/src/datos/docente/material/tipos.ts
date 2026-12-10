import {
  ClipboardCheck,
  FileText,
  Link as LinkIcon,
  Presentation,
  SquarePen,
  Video,
  type LucideIcon,
} from 'lucide-react-native';

/**
 * Las formas del material de una clase, las de
 * `packages/api/src/material/tipos.ts`.
 *
 * `Bimestre` es la unidad con la que trabaja el colegio —en la base sigue
 * llamándose `unidad`—: dentro de cada uno cuelgan los contenidos, las
 * actividades y los avisos. Nada existe suelto por fuera de uno.
 */

/**
 * Un bloque del cuerpo de una lección, tal como se edita. `clave` es del
 * editor y no de la base: identifica la fila mientras se compone.
 */
export type BloqueEditable =
  | {
      clave: string;
      tipo: 'texto';
      texto: string;
      /** Viene del editor con formato; sin esta marca es texto plano de antes. */
      html?: boolean;
    }
  | {
      clave: string;
      tipo: 'archivo' | 'imagen';
      /** Vacío mientras la subida no termina: todavía no se puede enlazar. */
      archivoId: string;
      nombre: string;
      peso: string;
      pie?: string;
      /** Solo para la pantalla: en qué punto va su subida. */
      subiendo?: boolean;
      fallo?: string;
    }
  | { clave: string; tipo: 'video' | 'enlace'; url: string; titulo?: string };

export type BloqueTexto = Extract<BloqueEditable, { tipo: 'texto' }>;
export type BloqueArchivo = Extract<BloqueEditable, { tipo: 'archivo' | 'imagen' }>;
export type BloqueEnlace = Extract<BloqueEditable, { tipo: 'video' | 'enlace' }>;

/** Una clave nueva para una fila del editor. */
export const claveDeBloque = () => `b-${Math.random().toString(36).slice(2, 10)}`;

export type ContenidoTipo = 'clase' | 'pdf' | 'video' | 'enlace';

export interface ArchivoAdjunto {
  id: string;
  nombre: string;
  peso: string;
  /** La propia imagen elegida, para verla antes de que termine de subir. */
  local?: string;
  /** Identificador en el almacén; falta mientras la subida está en curso. */
  archivoId?: string;
}

export interface Contenido {
  id: string;
  titulo: string;
  tipo: ContenidoTipo;
  publicado: boolean;
  /** El cuerpo, en el orden en que se lee. */
  bloques: BloqueEditable[];
  programado?: string;
}

export type ActividadTipo = 'calificada' | 'no-calificada' | 'evaluacion';

/** Cómo responde el alumno cada pregunta de una evaluación. */
export type PreguntaTipo = 'marcar' | 'escribir' | 'adjuntar';

export interface Opcion {
  id: string;
  texto: string;
}

export interface Pregunta {
  id: string;
  enunciado: string;
  tipo: PreguntaTipo;
  /** Solo en escribir y adjuntar: el texto bajo el título (`ayuda` en el servidor). */
  detalle?: string;
  opciones?: Opcion[];
  correctaId?: string;
  /** Puntos que vale; entre todas suman el puntaje de la evaluación. */
  puntos: number | null;
  /** Material del enunciado. */
  adjuntos?: ArchivoAdjunto[];
}

export interface Actividad {
  id: string;
  titulo: string;
  resumen: string;
  tipo: ActividadTipo;
  publicado: boolean;
  desde: string;
  hasta: string;
  /** Valores sin formato (`AAAA-MM-DDTHH:mm`, hora local) para el selector. */
  desdeValor: string;
  hastaValor: string;
  entregados: number;
  total: number;
  puntajeMaximo: number;
  grupal: boolean;
  grupos?: import('@contrato').GrupoTarea[];
  intentos: number;
  criterioNota: string;
  indicaciones: string;
  entregables: string[];
  archivos?: ArchivoAdjunto[];
  /** Minutos de los que dispone el alumno; solo en evaluaciones. */
  tiempoLimite?: number;
  preguntas?: Pregunta[];
}

export interface CursoAnuncio {
  id: string;
  titulo: string;
  /** Cuándo se publicó, ya formateado. */
  fecha: string;
  cuerpo: BloqueEditable[];
  /** Campos del formulario: con ellos se recompone `cuerpo` al guardar. */
  mensaje?: string;
  archivos?: ArchivoAdjunto[];
  leido: boolean;
  /** En borrador los alumnos todavía no lo ven. */
  visible: boolean;
}

export interface Bimestre {
  id: string;
  numero: number;
  titulo: string;
  publicado: boolean;
  contenidos: Contenido[];
  actividades: Actividad[];
  anuncios: CursoAnuncio[];
}

/** Glifo y rótulo de cada tipo de contenido. */
export const ESTILO_CONTENIDO: Record<ContenidoTipo, { Icono: LucideIcon; label: string }> = {
  clase: { Icono: Presentation, label: 'Clase' },
  pdf: { Icono: FileText, label: 'Material · PDF' },
  video: { Icono: Video, label: 'Material · Video' },
  enlace: { Icono: LinkIcon, label: 'Material · Enlace' },
};

export const ESTILO_ACTIVIDAD: Record<ActividadTipo, { Icono: LucideIcon; label: string }> = {
  calificada: { Icono: ClipboardCheck, label: 'Tarea calificada' },
  'no-calificada': { Icono: SquarePen, label: 'Tarea no calificada' },
  evaluacion: { Icono: ClipboardCheck, label: 'Evaluación' },
};
