/**
 * Las formas del material de un curso.
 *
 * Viven acá y no en el portal del docente porque administración edita
 * exactamente lo mismo: un solo juego de formas y un solo editor, así que no
 * hay manera de que las dos pantallas se desfasen.
 *
 * `Bimestre` es la unidad con la que trabaja el colegio —en la base sigue
 * llamándose `unidad`—: dentro de cada uno cuelgan los contenidos, las
 * actividades y los avisos. Nada existe suelto por fuera de uno.
 */
import {
  ClipboardCheck,
  FileText,
  Link as LinkIcon,
  Presentation,
  SquarePen,
  Video,
  type LucideIcon,
} from 'lucide-react'

/**
 * Un bloque del cuerpo de una lección, tal como se edita.
 *
 * `clave` es del editor y no de la base: identifica la fila mientras se
 * compone, para que React no pierda el foco al reordenar.
 */
export type BloqueEditable =
  | {
      clave: string
      tipo: 'texto'
      texto: string
      /** Viene del editor con formato; sin esta marca es texto plano de antes. */
      html?: boolean
    }
  | {
      clave: string
      tipo: 'archivo' | 'imagen'
      /** Vacío mientras la subida no termina: todavía no se puede enlazar. */
      archivoId: string
      nombre: string
      peso: string
      /** Texto al pie, en las imágenes. */
      pie?: string
      /** Solo para la pantalla: en qué punto va su subida. */
      subiendo?: boolean
      fallo?: string
    }
  | { clave: string; tipo: 'video' | 'enlace'; url: string; titulo?: string }

/** Una clave nueva para una fila del editor. */
export const claveDeBloque = () => `b-${Math.random().toString(36).slice(2, 10)}`

export type ContenidoTipo = 'clase' | 'pdf' | 'video' | 'enlace'

export type ArchivoAdjunto = {
  id: string
  nombre: string
  peso: string
  /**
   * URL local del archivo recién elegido, con la que se previsualiza mientras
   * sube. Los que ya estaban guardados no la tienen: su contenido se pide a la
   * API con la sesión puesta.
   */
  url?: string
  /**
   * Identificador en el almacén.
   *
   * Es lo que se enlaza al guardar la lección —no el archivo—, y falta
   * mientras la subida está en curso: hasta que llega, el adjunto todavía no
   * se puede referenciar.
   */
  archivoId?: string
}

export type Contenido = {
  id: string
  titulo: string
  tipo: ContenidoTipo
  publicado: boolean
  /**
   * El cuerpo, en el orden en que se lee: un párrafo, una separata, otro
   * párrafo, una imagen. El alumno lo ve exactamente así.
   */
  bloques: BloqueEditable[]
  /** Fecha y hora en que la clase se publica sola, si se programó. */
  programado?: string
}

export type ActividadTipo = 'calificada' | 'no-calificada' | 'evaluacion'

/** Cómo responde el alumno cada pregunta de una evaluación. */
export type PreguntaTipo = 'marcar' | 'escribir' | 'adjuntar'

export type Opcion = { id: string; texto: string }

export type Pregunta = {
  id: string
  /** El título de la pregunta: lo que se lee en grande. */
  enunciado: string
  tipo: PreguntaTipo
  /**
   * Solo en escribir y adjuntar: el texto del enunciado bajo el título —el
   * contexto, los datos o las indicaciones para responder—. En el servidor
   * viaja como `ayuda`.
   */
  detalle?: string
  /** Solo en `marcar`: las alternativas y cuál de ellas es la correcta. */
  opciones?: Opcion[]
  correctaId?: string
  /**
   * Puntos que vale. Todas las preguntas los definen y entre todas suman el
   * puntaje de la evaluación; solo los de `marcar` se califican solos, porque
   * su respuesta es segura. Escribir y adjuntar los asigna el docente al
   * corregir.
   */
  puntos: number | null
  /** Material del enunciado: se muestra junto al texto de la pregunta. */
  adjuntos?: ArchivoAdjunto[]
}

export type Actividad = {
  id: string
  titulo: string
  resumen: string
  tipo: ActividadTipo
  publicado: boolean
  desde: string
  hasta: string
  desdeValor: string
  hastaValor: string
  entregados: number
  total: number
  puntajeMaximo: number
  grupal: boolean
  grupos?: import('../tipos').GrupoTarea[]
  intentos: number
  criterioNota: string
  indicaciones: string
  entregables: string[]
  /** Material que el docente adjuntó al enunciado. */
  archivos?: ArchivoAdjunto[]
  /** Minutos de los que dispone el alumno; solo en evaluaciones. */
  tiempoLimite?: number
  preguntas?: Pregunta[]
}

export type CursoAnuncio = {
  id: string
  titulo: string
  /** Cuándo se publicó, ya formateado. */
  fecha: string
  /** Texto y adjuntos, en el mismo orden en que se publican. */
  cuerpo: BloqueEditable[]
  /** Campos del formulario. Se usan para recomponer `cuerpo` justo al guardar
   * y evitar que el estado visual del editor se pierda entre pantallas. */
  mensaje?: string
  archivos?: ArchivoAdjunto[]
  leido: boolean
  /** En borrador los alumnos todavía no lo ven. */
  visible: boolean
}

/**
 * El plan se organiza por bimestre, que es la unidad con la que trabaja el
 * colegio: dentro de cada uno cuelgan los contenidos (clases y material) y las
 * actividades (tareas y evaluaciones). Crear algo siempre es crearlo dentro de
 * un bimestre; no hay nada suelto por fuera.
 */
export type Bimestre = {
  id: string
  numero: number
  titulo: string
  publicado: boolean
  contenidos: Contenido[]
  actividades: Actividad[]
  anuncios: CursoAnuncio[]
}

/*
 * El plan de ejemplo que vivía aquí se retiró: el temario, las actividades y
 * los avisos llegan del backend y se editan contra él. Lo que queda son las
 * formas —`Bimestre`, `Contenido`, `Actividad`, `CursoAnuncio`— que la
 * pantalla sigue usando y que el adaptador de `datos/material.ts` rellena.
 */

/** Glifo y rótulo de cada tipo de contenido. */
export const ESTILO_CONTENIDO: Record<ContenidoTipo, { Icono: LucideIcon; label: string }> = {
  clase: { Icono: Presentation, label: 'Clase' },
  pdf: { Icono: FileText, label: 'Material · PDF' },
  video: { Icono: Video, label: 'Material · Video' },
  enlace: { Icono: LinkIcon, label: 'Material · Enlace' },
}

export const ESTILO_ACTIVIDAD: Record<ActividadTipo, { Icono: LucideIcon; label: string }> = {
  calificada: { Icono: ClipboardCheck, label: 'Tarea calificada' },
  'no-calificada': { Icono: SquarePen, label: 'Tarea no calificada' },
  evaluacion: { Icono: ClipboardCheck, label: 'Evaluación' },
}

