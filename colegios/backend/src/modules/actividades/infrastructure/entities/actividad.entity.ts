import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  Unique,
} from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Asignacion } from '../../../programacion/infrastructure/entities/programacion.entity';

export type TipoActividad =
  | 'tarea_calificada'
  | 'tarea_libre'
  | 'evaluacion'
  | 'foro';

/**
 * Actividad: tarea, evaluación o foro de curso.
 *
 * Los tres comparten tabla porque comparten ciclo de vida —se publican, tienen
 * ventana, se entregan y se califican— y todas las consultas del alumno
 * («¿qué tengo pendiente?») los quieren juntos. Lo que cada tipo añade vive en
 * su propia tabla, no en columnas nulas repartidas por aquí.
 *
 * `publicadaEn` nulo significa borrador: el docente la prepara y no existe
 * para el alumno hasta que la publica.
 */
@Entity('actividades')
@Index('ix_actividad_asignacion', ['asignacionId', 'publicadaEn'])
@Check(
  'ck_actividad_ventana',
  '"cierra_en" IS NULL OR "abre_en" IS NULL OR "cierra_en" > "abre_en"',
)
@Check(
  'ck_actividad_puntaje',
  `("tipo" = 'tarea_libre' AND "puntaje_max" = 0)
   OR ("tipo" <> 'tarea_libre' AND "puntaje_max" > 0 AND "puntaje_max" <= 20)`,
)
export class Actividad extends EntidadBase {
  @Column({ name: 'asignacion_id', type: 'uuid' })
  asignacionId!: string;

  @ManyToOne(() => Asignacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion?: Asignacion;

  /** A qué bimestre cuenta. Lo resuelve el calendario según la fecha. */
  @Column({ name: 'periodo_id', type: 'uuid' })
  periodoId!: string;

  @Column({ name: 'unidad_id', type: 'uuid', nullable: true })
  unidadId!: string | null;

  @Column({ name: 'tipo', type: 'varchar', length: 25 })
  tipo!: TipoActividad;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  /** Consigna en bloques: texto, adjuntos, enlaces. Forma abierta por diseño. */
  @Column({ name: 'consigna', type: 'jsonb', default: () => `'[]'::jsonb` })
  consigna!: unknown[];

  @Column({
    name: 'puntaje_max',
    type: 'numeric',
    precision: 4,
    scale: 2,
    default: 20,
  })
  puntajeMax!: string;

  @Column({ name: 'publicada_en', type: 'timestamptz', nullable: true })
  publicadaEn!: Date | null;

  @Column({ name: 'abre_en', type: 'timestamptz', nullable: true })
  abreEn!: Date | null;

  @Column({ name: 'cierra_en', type: 'timestamptz', nullable: true })
  cierraEn!: Date | null;

  get estaPublicada(): boolean {
    return this.publicadaEn !== null;
  }

  /**
   * ¿Admite entregas ahora?
   *
   * Se evalúa en el servidor y no en el portal: la hora del navegador la pone
   * el usuario, y con una ventana de entrega eso es justo lo que no puede
   * decidir el cliente.
   *
   * Cerrado el plazo, no hay excepción posible desde acá: la única forma de
   * aceptar algo tarde es que el propio docente mueva `cierraEn` —«les doy dos
   * días más»—, no una bandera que reabra la entrega por su cuenta.
   */
  admiteEntrega(ahora: Date = new Date()): boolean {
    if (!this.estaPublicada) return false;
    if (this.abreEn && ahora < this.abreEn) return false;
    if (this.cierraEn && ahora > this.cierraEn) return false;
    return true;
  }

  /**
   * ¿La entrega llegó después del cierre?
   *
   * Solo puede pasar con una entrega que arrancó a tiempo —un intento de
   * evaluación abierto antes del cierre, terminado después—: `admiteEntrega`
   * ya bloqueó cualquier otro camino.
   */
  esTardia(ahora: Date = new Date()): boolean {
    return this.cierraEn !== null && ahora > this.cierraEn;
  }
}

/**
 * Criterio de la rúbrica de una actividad.
 *
 * Puede enlazar con un criterio del currículo —y entonces la nota alimenta el
 * consolidado de esa competencia— o ser texto libre para algo puntual.
 */
@Entity('actividad_criterios')
@Check('ck_actcrit_peso', '"peso" >= 0 AND "peso" <= 100')
export class ActividadCriterio extends EntidadBase {
  @Index()
  @Column({ name: 'actividad_id', type: 'uuid' })
  actividadId!: string;

  @ManyToOne(() => Actividad, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actividad_id' })
  actividad?: Actividad;

  /** Nulo cuando el criterio no viene del currículo. */
  @Column({ name: 'criterio_id', type: 'uuid', nullable: true })
  criterioId!: string | null;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  @Column({ name: 'descripcion', type: 'text', nullable: true })
  descripcion!: string | null;

  @Column({ name: 'peso', type: 'numeric', precision: 5, scale: 2 })
  peso!: string;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}

/** Datos propios de una evaluación tipo cuestionario. */
@Entity('evaluaciones')
@Check('ck_evaluacion_intentos', '"intentos_max" >= 1')
export class Evaluacion extends EntidadBase {
  @Column({ name: 'actividad_id', type: 'uuid', unique: true })
  actividadId!: string;

  @ManyToOne(() => Actividad, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actividad_id' })
  actividad?: Actividad;

  /** Nulo si no tiene cronómetro. */
  @Column({ name: 'limite_segundos', type: 'int', nullable: true })
  limiteSegundos!: number | null;

  @Column({ name: 'intentos_max', type: 'int', default: 1 })
  intentosMax!: number;

  @Column({ name: 'mezcla_preguntas', type: 'boolean', default: false })
  mezclaPreguntas!: boolean;

  @Column({
    name: 'muestra_respuestas',
    type: 'varchar',
    length: 20,
    default: 'al_cerrar',
  })
  muestraRespuestas!: 'al_enviar' | 'al_cerrar' | 'nunca';
}

export type TipoPregunta = 'opcion' | 'texto' | 'archivo';

@Entity('preguntas')
@Unique('uq_pregunta_orden', ['evaluacionId', 'orden'])
export class Pregunta extends EntidadBase {
  @Index()
  @Column({ name: 'evaluacion_id', type: 'uuid' })
  evaluacionId!: string;

  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_id' })
  evaluacion?: Evaluacion;

  @Column({ name: 'orden', type: 'int' })
  orden!: number;

  @Column({ name: 'tipo', type: 'varchar', length: 15 })
  tipo!: TipoPregunta;

  @Column({ name: 'enunciado', type: 'text' })
  enunciado!: string;

  @Column({ name: 'ayuda', type: 'text', nullable: true })
  ayuda!: string | null;

  /** Si admite varias opciones correctas a la vez. */
  @Column({ name: 'multiple', type: 'boolean', default: false })
  multiple!: boolean;

  @Column({
    name: 'puntaje',
    type: 'numeric',
    precision: 4,
    scale: 2,
    default: 1,
  })
  puntaje!: string;
}

/**
 * Opción de una pregunta de alternativas.
 *
 * `esCorrecta` nunca sale hacia el alumno: el servicio arma la vista del
 * cuestionario sin ese campo. Enviarlo y ocultarlo en el portal sería regalar
 * las respuestas a quien abra las herramientas del navegador.
 */
/**
 * El material del enunciado de una pregunta: una imagen o un archivo que el
 * docente adjunta para que el alumno lo vea junto al texto.
 */
@Entity('pregunta_archivos')
@Unique('uq_pregunta_archivo', ['preguntaId', 'archivoId'])
export class PreguntaArchivo extends EntidadBase {
  @Index()
  @Column({ name: 'pregunta_id', type: 'uuid' })
  preguntaId!: string;

  @ManyToOne(() => Pregunta, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pregunta_id' })
  pregunta?: Pregunta;

  @Index()
  @Column({ name: 'archivo_id', type: 'uuid' })
  archivoId!: string;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}

@Entity('opciones')
export class Opcion extends EntidadBase {
  @Index()
  @Column({ name: 'pregunta_id', type: 'uuid' })
  preguntaId!: string;

  @ManyToOne(() => Pregunta, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pregunta_id' })
  pregunta?: Pregunta;

  @Column({ name: 'texto', type: 'text' })
  texto!: string;

  @Column({ name: 'es_correcta', type: 'boolean', default: false })
  esCorrecta!: boolean;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}
