import { Column, Entity, Index, JoinColumn, OneToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { columnaCifrada } from '../../../../shared/seguridad/cifrado-datos';
import { Usuario } from '../../../iam/infrastructure/entities/usuario.entity';

/**
 * Perfiles.
 *
 * Se separan de `usuarios` porque son cosas distintas: la cuenta es el acceso,
 * el perfil es la persona en su papel dentro del colegio. Un mismo usuario
 * puede tener perfil de docente y de apoderado a la vez, y cada uno lleva
 * datos que al otro no le corresponden.
 */

@Entity('alumnos')
export class Alumno extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid', unique: true })
  usuarioId!: string;

  @OneToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  /** Código del colegio, el que aparece en la libreta. */
  @Column({ name: 'codigo', type: 'varchar', length: 30, unique: true })
  codigo!: string;

  @Column({ name: 'fecha_nacimiento', type: 'date', nullable: true })
  fechaNacimiento!: string | null;

  @Column({ name: 'sexo', type: 'char', length: 1, nullable: true })
  sexo!: 'M' | 'F' | null;

  /** La suya; sin ella, el perfil muestra la de su apoderado principal. */
  @Column({ name: 'direccion', type: 'text', nullable: true, transformer: columnaCifrada })
  direccion!: string | null;

  /** Alergias, medicación, lo que el tutor debe saber en una emergencia. */
  @Column({ name: 'observaciones_salud', type: 'text', nullable: true, transformer: columnaCifrada })
  observacionesSalud!: string | null;
}

export type CondicionDocente = 'nombrado' | 'contratado';

@Entity('docentes')
export class Docente extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid', unique: true })
  usuarioId!: string;

  @OneToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  @Column({ name: 'codigo', type: 'varchar', length: 30, unique: true })
  codigo!: string;

  @Column({
    name: 'especialidad',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  especialidad!: string | null;

  @Column({ name: 'condicion', type: 'varchar', length: 20, nullable: true })
  condicion!: CondicionDocente | null;

  @Column({ name: 'ingreso_en', type: 'date', nullable: true })
  ingresoEn!: string | null;

  @Column({ name: 'fecha_nacimiento', type: 'date', nullable: true })
  fechaNacimiento!: string | null;

  @Column({ name: 'direccion', type: 'text', nullable: true, transformer: columnaCifrada })
  direccion!: string | null;
}

@Entity('apoderados')
export class Apoderado extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid', unique: true })
  usuarioId!: string;

  @OneToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  @Column({ name: 'codigo', type: 'varchar', length: 30, unique: true })
  codigo!: string;

  @Column({ name: 'ocupacion', type: 'varchar', length: 120, nullable: true })
  ocupacion!: string | null;

  @Column({ name: 'direccion', type: 'text', nullable: true, transformer: columnaCifrada })
  direccion!: string | null;

  @Column({ name: 'distrito', type: 'varchar', length: 80, nullable: true })
  distrito!: string | null;
}

export type Parentesco = 'madre' | 'padre' | 'tutor' | 'otro';

/**
 * El vínculo apoderado ↔ alumno.
 *
 * Es la tabla que decide qué ve un padre en su portal, así que su exactitud es
 * una cuestión de privacidad y no solo de datos. Por eso lleva vigencia: un
 * divorcio o un cambio de tutela retira el acceso sin borrar el histórico de
 * quién pudo ver qué.
 */
@Entity('apoderado_alumno')
@Unique('uq_apoderado_alumno', ['apoderadoId', 'alumnoId'])
@Index('ix_vinculo_alumno', ['alumnoId'])
@Index('ix_vinculo_apoderado', ['apoderadoId'])
export class ApoderadoAlumno extends EntidadBase {
  @Column({ name: 'apoderado_id', type: 'uuid' })
  apoderadoId!: string;

  @Column({ name: 'alumno_id', type: 'uuid' })
  alumnoId!: string;

  @Column({ name: 'parentesco', type: 'varchar', length: 20 })
  parentesco!: Parentesco;

  /** Quien recibe los avisos críticos; solo uno por alumno. */
  @Column({ name: 'es_principal', type: 'boolean', default: false })
  esPrincipal!: boolean;

  @Column({ name: 'autorizado_recoger', type: 'boolean', default: true })
  autorizadoRecoger!: boolean;

  @Column({ name: 'desde', type: 'date' })
  desde!: string;

  /** Nulo mientras el vínculo siga vigente. */
  @Column({ name: 'hasta', type: 'date', nullable: true })
  hasta!: string | null;

  get estaVigente(): boolean {
    const hoy = new Date().toISOString().slice(0, 10);
    return this.desde <= hoy && (this.hasta === null || this.hasta >= hoy);
  }
}
