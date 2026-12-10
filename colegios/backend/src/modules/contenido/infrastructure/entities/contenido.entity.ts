import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Asignacion } from '../../../programacion/infrastructure/entities/programacion.entity';

/** Unidad del temario: agrupa lecciones dentro de una asignación. */
@Entity('unidades')
@Unique('uq_unidad', ['asignacionId', 'numero'])
export class Unidad extends EntidadBase {
  @Index()
  @Column({ name: 'asignacion_id', type: 'uuid' })
  asignacionId!: string;

  @ManyToOne(() => Asignacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion?: Asignacion;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;
}

@Entity('lecciones')
@Unique('uq_leccion_orden', ['unidadId', 'orden'])
export class Leccion extends EntidadBase {
  @Index()
  @Column({ name: 'unidad_id', type: 'uuid' })
  unidadId!: string;

  @ManyToOne(() => Unidad, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'unidad_id' })
  unidad?: Unidad;

  @Column({ name: 'orden', type: 'int' })
  orden!: number;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  /** Nulo = borrador. El alumno no ve la lección hasta que se publica. */
  @Column({ name: 'publicada_en', type: 'timestamptz', nullable: true })
  publicadaEn!: Date | null;
}

export type TipoBloqueContenido =
  | 'texto'
  | 'video'
  | 'podcast'
  | 'imagen'
  | 'archivo'
  | 'enlace';

/**
 * Bloque de contenido de una lección.
 *
 * `contenido` va en `jsonb` porque la forma es genuinamente distinta por tipo:
 * un texto lleva cuerpo con formato, un video lleva miniatura y duración, un
 * podcast lleva episodio. Modelarlo en columnas obligaría a una tabla por tipo
 * o a una decena de columnas nulas, y el temario se edita como una lista
 * ordenada de piezas heterogéneas.
 */
@Entity('bloques_contenido')
export class BloqueContenido extends EntidadBase {
  @Index()
  @Column({ name: 'leccion_id', type: 'uuid' })
  leccionId!: string;

  @ManyToOne(() => Leccion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'leccion_id' })
  leccion?: Leccion;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;

  @Column({ name: 'tipo', type: 'varchar', length: 15 })
  tipo!: TipoBloqueContenido;

  @Column({ name: 'contenido', type: 'jsonb' })
  contenido!: Record<string, unknown>;
}

export type EstadoLeccion = 'pendiente' | 'actual' | 'completada';

/** Avance de un alumno por el temario. */
@Entity('leccion_progreso')
@Unique('uq_progreso', ['leccionId', 'alumnoId'])
export class LeccionProgreso extends EntidadBase {
  @Column({ name: 'leccion_id', type: 'uuid' })
  leccionId!: string;

  @Index()
  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'estado', type: 'varchar', length: 15, default: 'pendiente' })
  estado!: EstadoLeccion;

  @Column({ name: 'completada_en', type: 'timestamptz', nullable: true })
  completadaEn!: Date | null;
}
