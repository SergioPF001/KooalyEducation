import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Grado } from '../../../institucion/infrastructure/entities/catalogo.entity';
import { AnioLectivo } from '../../../institucion/infrastructure/entities/anio-lectivo.entity';

export type Turno = 'mañana' | 'tarde';

/**
 * Aula: la sección concreta de un año —«4.º B, turno mañana»—.
 *
 * No es un salón físico. El ambiente donde se dicta va en el bloque de horario,
 * porque una misma sección usa el laboratorio unas horas y su salón el resto.
 */
@Entity('aulas')
/* Única entre las vigentes: un aula eliminada no reserva su letra. */
@Index('uq_aula', ['anioLectivoId', 'gradoId', 'letra'], {
  unique: true,
  where: '"eliminado_en" IS NULL',
})
@Check('ck_aula_cupo', '"cupo" > 0')
export class Aula extends EntidadBase {
  @Index()
  @Column({ name: 'anio_lectivo_id', type: 'uuid' })
  anioLectivoId!: string;

  @ManyToOne(() => AnioLectivo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'anio_lectivo_id' })
  anioLectivo?: AnioLectivo;

  @Column({ name: 'grado_id', type: 'uuid' })
  gradoId!: string;

  @ManyToOne(() => Grado, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'grado_id' })
  grado?: Grado;

  @Column({ name: 'letra', type: 'varchar', length: 2 })
  letra!: string;

  @Column({ name: 'turno', type: 'varchar', length: 10 })
  turno!: Turno;

  @Column({ name: 'cupo', type: 'int' })
  cupo!: number;

  /** El tutor del aula: ve asistencia y consolidado de toda su sección. */
  @Column({ name: 'tutor_docente_id', type: 'uuid', nullable: true })
  tutorDocenteId!: string | null;

  /** Si recibe matrículas nuevas; cerrada no admite a nadie, sobre cupo o no. */
  @Column({ name: 'matricula_abierta', type: 'boolean', default: true })
  matriculaAbierta!: boolean;
}

export type EstadoMatricula = 'activa' | 'trasladada' | 'retirada';

/**
 * Matrícula: lo que une a un alumno con un aula en un año concreto.
 *
 * El alumno nunca se relaciona con el aula directamente. Sin esta tabla, el
 * histórico se pierde en la primera promoción y un repitente pisaría sus
 * propios datos del año anterior.
 *
 * Casi todo lo demás —cargos, notas consolidadas— cuelga de la matrícula y no
 * del alumno, precisamente para que quede adscrito a su año.
 */
@Entity('matriculas')
@Index('ix_matricula_aula', ['aulaId'])
@Index('ix_matricula_alumno', ['alumnoId'])
export class Matricula extends EntidadBase {
  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'aula_id', type: 'uuid' })
  aulaId!: string;

  @ManyToOne(() => Aula, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'aula_id' })
  aula?: Aula;

  /** Redundante con el aula, pero necesario para el único por alumno y año. */
  @Column({ name: 'anio_lectivo_id', type: 'uuid' })
  anioLectivoId!: string;

  @Column({ name: 'codigo', type: 'varchar', length: 30, unique: true })
  codigo!: string;

  @Column({ name: 'estado', type: 'varchar', length: 20, default: 'activa' })
  estado!: EstadoMatricula;

  @Column({ name: 'matriculado_en', type: 'date' })
  matriculadoEn!: string;

  @Column({ name: 'retirado_en', type: 'date', nullable: true })
  retiradoEn!: string | null;

  get estaActiva(): boolean {
    return this.estado === 'activa';
  }
}
