import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Asignacion } from '../../../programacion/infrastructure/entities/programacion.entity';
import { Unidad } from './contenido.entity';

/**
 * Aviso del docente a su curso.
 *
 * Cuelga de la asignación y no del curso: el mismo curso se dicta en dos
 * secciones y un aviso de una no vale para la otra.
 *
 * `publicadoEn` nulo es borrador. El docente redacta el aviso de la salida de
 * campo y lo publica cuando la dirección confirma la fecha; hasta entonces no
 * existe para el alumno.
 */
@Entity('anuncios_curso')
@Index('ix_anuncio_asignacion', ['asignacionId', 'creadoEn'])
export class AnuncioCurso extends EntidadBase {
  @Column({ name: 'asignacion_id', type: 'uuid' })
  asignacionId!: string;

  @ManyToOne(() => Asignacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion?: Asignacion;

  @Index()
  @Column({ name: 'unidad_id', type: 'uuid', nullable: true })
  unidadId!: string | null;

  @ManyToOne(() => Unidad, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'unidad_id' })
  unidad?: Unidad | null;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  /** Párrafos del aviso. Misma forma abierta que la consigna de una actividad. */
  @Column({ name: 'cuerpo', type: 'jsonb', default: () => `'[]'::jsonb` })
  cuerpo!: unknown[];

  @Column({ name: 'publicado_en', type: 'timestamptz', nullable: true })
  publicadoEn!: Date | null;

  get estaPublicado(): boolean {
    return this.publicadoEn !== null;
  }
}

/**
 * Quién leyó qué aviso.
 *
 * Una fila por persona y aviso, y no una marca de agua como en mensajería: los
 * avisos se leen en cualquier orden y hace falta saber exactamente cuáles
 * quedan pendientes, no «desde cuándo».
 */
@Entity('anuncio_lecturas')
@Unique('uq_anuncio_lectura', ['anuncioId', 'usuarioId'])
export class AnuncioLectura extends EntidadBase {
  @Column({ name: 'anuncio_id', type: 'uuid' })
  anuncioId!: string;

  @ManyToOne(() => AnuncioCurso, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'anuncio_id' })
  anuncio?: AnuncioCurso;

  @Index()
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'leido_en', type: 'timestamptz' })
  leidoEn!: Date;
}
