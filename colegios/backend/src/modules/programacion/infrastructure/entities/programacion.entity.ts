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
import { Aula } from '../../../matricula/infrastructure/entities/matricula.entity';
import { Curso } from '../../../curriculo/infrastructure/entities/curriculo.entity';

/**
 * Asignación: qué docente dicta qué curso a qué sección.
 *
 * Es la pieza central del modelo académico. Actividades, horario, sesiones y
 * notas cuelgan de aquí y no del curso suelto, porque «Matemática de 4.º» sin
 * decir a qué sección ni con qué profesor no identifica nada.
 */
@Entity('asignaciones')
@Unique('uq_asignacion', ['cursoId', 'aulaId', 'anioLectivoId'])
@Index('ix_asignacion_docente', ['docenteId'])
@Index('ix_asignacion_aula', ['aulaId'])
export class Asignacion extends EntidadBase {
  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId!: string;

  @ManyToOne(() => Curso, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curso_id' })
  curso?: Curso;

  @Column({ name: 'aula_id', type: 'uuid' })
  aulaId!: string;

  @ManyToOne(() => Aula, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'aula_id' })
  aula?: Aula;

  @Column({ name: 'docente_id', type: 'uuid' })
  docenteId!: string;

  @Column({ name: 'anio_lectivo_id', type: 'uuid' })
  anioLectivoId!: string;

  /**
   * Si las tareas calificadas cuentan para el promedio del curso. Lo decide
   * el docente desde Calificaciones; apagado, se ven como referencia.
   */
  @Column({ name: 'tareas_en_promedio', type: 'boolean', default: false })
  tareasEnPromedio!: boolean;
}

export type TipoBloque = 'clase' | 'receso' | 'almuerzo';
export type ModalidadHorario = 'presencial' | 'virtual';

/**
 * Bloque del horario semanal.
 *
 * La restricción que impide cruces vive en la base (`EXCLUDE` con
 * `btree_gist`): un docente no puede estar en dos aulas a la vez ni un
 * ambiente ocuparse dos veces en la misma franja. Ponerlo ahí y no en el
 * servicio es lo que garantiza que no se cuele por una ruta nueva.
 */
@Entity('bloques_horario')
@Check('ck_bloque_horas', '"hora_fin" > "hora_inicio"')
@Check('ck_bloque_dia', '"dia_semana" BETWEEN 1 AND 5')
export class BloqueHorario extends EntidadBase {
  /** Nulo en receso y almuerzo, que no pertenecen a ningún curso. */
  @Index()
  @Column({ name: 'asignacion_id', type: 'uuid', nullable: true })
  asignacionId!: string | null;

  @ManyToOne(() => Asignacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion?: Asignacion;

  @Index()
  @Column({ name: 'aula_id', type: 'uuid' })
  aulaId!: string;

  /** Redundante con la asignación, pero el EXCLUDE lo necesita en la fila. */
  @Column({ name: 'docente_id', type: 'uuid', nullable: true })
  docenteId!: string | null;

  @Column({ name: 'dia_semana', type: 'int' })
  diaSemana!: number;

  @Column({ name: 'hora_inicio', type: 'time' })
  horaInicio!: string;

  @Column({ name: 'hora_fin', type: 'time' })
  horaFin!: string;

  @Column({ name: 'tipo', type: 'varchar', length: 15, default: 'clase' })
  tipo!: TipoBloque;

  @Column({
    name: 'modalidad',
    type: 'varchar',
    length: 12,
    default: 'presencial',
  })
  modalidad!: ModalidadHorario;

  @Column({ name: 'ambiente', type: 'varchar', length: 40, nullable: true })
  ambiente!: string | null;
}

export type EstadoSesion = 'programada' | 'dictada' | 'suspendida';

/**
 * Sesión: la clase de un día concreto.
 *
 * Existe como fila propia porque la asistencia cuelga de ella. Sin sesión, no
 * habría a qué asociar «faltó el martes» ni forma de distinguir una clase
 * suspendida de una a la que nadie asistió.
 */
@Entity('sesiones')
@Unique('uq_sesion', ['asignacionId', 'fecha', 'bloqueHorarioId'])
@Index('ix_sesion_fecha', ['fecha'])
export class Sesion extends EntidadBase {
  @Column({ name: 'asignacion_id', type: 'uuid' })
  asignacionId!: string;

  @ManyToOne(() => Asignacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion?: Asignacion;

  @Column({ name: 'bloque_horario_id', type: 'uuid', nullable: true })
  bloqueHorarioId!: string | null;

  @Column({ name: 'fecha', type: 'date' })
  fecha!: string;

  @Column({ name: 'tema', type: 'varchar', length: 200, nullable: true })
  tema!: string | null;

  @Column({
    name: 'estado',
    type: 'varchar',
    length: 20,
    default: 'programada',
  })
  estado!: EstadoSesion;
}
