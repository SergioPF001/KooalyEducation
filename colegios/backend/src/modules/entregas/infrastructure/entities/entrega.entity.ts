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
import {
  Actividad,
  Evaluacion,
  Pregunta,
} from '../../../actividades/infrastructure/entities/actividad.entity';

export type EstadoEntrega = 'pendiente' | 'entregada' | 'tarde' | 'corregida';

/**
 * Entrega de un alumno.
 *
 * Una por alumno y actividad, garantizado por un único en la base. Reenviar
 * actualiza la misma fila en vez de crear otra: si hubiera varias, el docente
 * tendría que adivinar cuál corregir.
 */
@Entity('entregas')
@Unique('uq_entrega', ['actividadId', 'alumnoId'])
@Index('ix_entrega_actividad', ['actividadId', 'estado'])
@Index('ix_entrega_alumno', ['alumnoId'])
export class Entrega extends EntidadBase {
  @Column({ name: 'actividad_id', type: 'uuid' })
  actividadId!: string;

  @ManyToOne(() => Actividad, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actividad_id' })
  actividad?: Actividad;

  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  /** Quien envió en nombre del grupo; nulo en tareas individuales. */
  @Column({ name: 'presentado_por_alumno_id', type: 'uuid', nullable: true })
  presentadoPorAlumnoId!: string | null;

  @Column({ name: 'estado', type: 'varchar', length: 20, default: 'pendiente' })
  estado!: EstadoEntrega;

  @Column({ name: 'texto', type: 'text', nullable: true })
  texto!: string | null;

  @Column({ name: 'entregado_en', type: 'timestamptz', nullable: true })
  entregadoEn!: Date | null;

  get fueEntregada(): boolean {
    return (
      this.estado === 'entregada' ||
      this.estado === 'tarde' ||
      this.estado === 'corregida'
    );
  }
}

@Entity('entrega_archivos')
export class EntregaArchivo extends EntidadBase {
  @Index()
  @Column({ name: 'entrega_id', type: 'uuid' })
  entregaId!: string;

  @ManyToOne(() => Entrega, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entrega_id' })
  entrega?: Entrega;

  @Column({ name: 'archivo_id', type: 'uuid' })
  archivoId!: string;
}

/** Una versión inmutable de cada envío de una tarea. */
@Entity('entrega_intentos')
@Unique('uq_entrega_intento', ['entregaId', 'numero'])
@Index('ix_entrega_intento_entrega', ['entregaId', 'numero'])
export class EntregaIntento extends EntidadBase {
  @Column({ name: 'entrega_id', type: 'uuid' })
  entregaId!: string;

  @ManyToOne(() => Entrega, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entrega_id' })
  entrega?: Entrega;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'texto', type: 'text', nullable: true })
  texto!: string | null;

  @Column({ name: 'entregado_en', type: 'timestamptz' })
  entregadoEn!: Date;

  @Column({ name: 'estado', type: 'varchar', length: 20 })
  estado!: EstadoEntrega;
}

@Entity('entrega_intento_archivos')
@Unique('uq_entrega_intento_archivo', ['intentoId', 'archivoId'])
export class EntregaIntentoArchivo extends EntidadBase {
  @Index()
  @Column({ name: 'intento_id', type: 'uuid' })
  intentoId!: string;

  @ManyToOne(() => EntregaIntento, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'intento_id' })
  intento?: EntregaIntento;

  @Column({ name: 'archivo_id', type: 'uuid' })
  archivoId!: string;
}

/**
 * Intento de una evaluación.
 *
 * `iniciadoEn` lo pone el servidor: el límite de tiempo se mide contra ese
 * instante y no contra lo que diga el navegador, que es un dato que el propio
 * examinado controla.
 */
@Entity('intentos_evaluacion')
@Unique('uq_intento', ['evaluacionId', 'alumnoId', 'numero'])
@Check('ck_intento_numero', '"numero" >= 1')
export class IntentoEvaluacion extends EntidadBase {
  @Index()
  @Column({ name: 'evaluacion_id', type: 'uuid' })
  evaluacionId!: string;

  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_id' })
  evaluacion?: Evaluacion;

  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'iniciado_en', type: 'timestamptz' })
  iniciadoEn!: Date;

  /** Nulo mientras está en curso. */
  @Column({ name: 'enviado_en', type: 'timestamptz', nullable: true })
  enviadoEn!: Date | null;

  @Column({
    name: 'puntaje',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  puntaje!: string | null;

  /** ¿Se agotó el tiempo, contado desde el inicio que registró el servidor? */
  expiro(limiteSegundos: number | null, ahora: Date = new Date()): boolean {
    if (limiteSegundos === null) return false;
    return ahora.getTime() - this.iniciadoEn.getTime() > limiteSegundos * 1000;
  }
}

@Entity('respuestas')
@Unique('uq_respuesta', ['intentoId', 'preguntaId'])
export class Respuesta extends EntidadBase {
  @Index()
  @Column({ name: 'intento_id', type: 'uuid' })
  intentoId!: string;

  @ManyToOne(() => IntentoEvaluacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'intento_id' })
  intento?: IntentoEvaluacion;

  @Column({ name: 'pregunta_id', type: 'uuid' })
  preguntaId!: string;

  @ManyToOne(() => Pregunta, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pregunta_id' })
  pregunta?: Pregunta;

  /** Opciones marcadas, cuando la pregunta es de alternativas. */
  @Column({
    name: 'opciones_ids',
    type: 'uuid',
    array: true,
    default: () => `'{}'`,
  })
  opcionesIds!: string[];

  @Column({ name: 'texto', type: 'text', nullable: true })
  texto!: string | null;

  /** Automático en las de alternativas; lo pone el docente en las abiertas. */
  @Column({
    name: 'puntaje',
    type: 'numeric',
    precision: 4,
    scale: 2,
    nullable: true,
  })
  puntaje!: string | null;
}

/**
 * Un archivo adjunto a la respuesta de una pregunta de tipo «adjuntar».
 *
 * Tabla de enlace y no una columna en `Respuesta`: el alumno puede adjuntar
 * más de un archivo a la misma pregunta, igual que en una tarea normal
 * (`entrega_archivos`).
 */
@Entity('respuesta_archivos')
@Unique('uq_respuesta_archivo', ['respuestaId', 'archivoId'])
export class RespuestaArchivo extends EntidadBase {
  @Index()
  @Column({ name: 'respuesta_id', type: 'uuid' })
  respuestaId!: string;

  @ManyToOne(() => Respuesta, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'respuesta_id' })
  respuesta?: Respuesta;

  @Column({ name: 'archivo_id', type: 'uuid' })
  archivoId!: string;
}
