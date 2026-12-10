import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Sesion } from '../../../programacion/infrastructure/entities/programacion.entity';

export type EstadoAsistencia = 'asistio' | 'tardanza' | 'falta' | 'justificado';

/**
 * Asistencia de un alumno a una sesión.
 *
 * Una por sesión y alumno, garantizado por un único: pasar lista dos veces
 * corrige el registro en lugar de duplicarlo, que es lo que el docente espera
 * cuando se equivoca y vuelve a marcar.
 */
@Entity('asistencias')
@Unique('uq_asistencia', ['sesionId', 'alumnoId'])
@Index('ix_asistencia_alumno', ['alumnoId'])
export class Asistencia extends EntidadBase {
  @Column({ name: 'sesion_id', type: 'uuid' })
  sesionId!: string;

  @ManyToOne(() => Sesion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sesion_id' })
  sesion?: Sesion;

  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'estado', type: 'varchar', length: 15 })
  estado!: EstadoAsistencia;

  @Column({ name: 'hora_entrada', type: 'time', nullable: true })
  horaEntrada!: string | null;

  @Column({ name: 'hora_salida', type: 'time', nullable: true })
  horaSalida!: string | null;

  @Column({ name: 'justificacion_id', type: 'uuid', nullable: true })
  justificacionId!: string | null;

  @Column({ name: 'observacion', type: 'varchar', length: 300, nullable: true })
  observacion!: string | null;

  /** Cuenta para el porcentaje de asistencia. La tardanza sí cuenta como presente. */
  get cuentaComoPresente(): boolean {
    return this.estado === 'asistio' || this.estado === 'tardanza';
  }
}

export type EstadoJustificacion = 'pendiente' | 'aprobada' | 'rechazada';

/**
 * Justificación de una falta.
 *
 * La presenta el apoderado y la aprueba el tutor. Hasta que se aprueba, la
 * falta sigue contando: dar por buena una justificación sin revisarla haría
 * inútil el registro.
 */
@Entity('justificaciones')
@Index('ix_justificacion_alumno', ['alumnoId'])
export class Justificacion extends EntidadBase {
  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'desde', type: 'date' })
  desde!: string;

  @Column({ name: 'hasta', type: 'date' })
  hasta!: string;

  @Column({ name: 'motivo', type: 'text' })
  motivo!: string;

  @Column({ name: 'archivo_id', type: 'uuid', nullable: true })
  archivoId!: string | null;

  @Column({ name: 'estado', type: 'varchar', length: 15, default: 'pendiente' })
  estado!: EstadoJustificacion;

  @Column({ name: 'resuelta_por', type: 'uuid', nullable: true })
  resueltaPor!: string | null;

  @Column({ name: 'resuelta_en', type: 'timestamptz', nullable: true })
  resueltaEn!: Date | null;
}
