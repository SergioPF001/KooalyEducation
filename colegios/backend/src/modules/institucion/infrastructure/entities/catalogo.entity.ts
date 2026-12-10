import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

/**
 * Institución. Existe desde el primer día aunque hoy haya un solo colegio:
 * añadir el alcance después obliga a reescribir cada consulta y cada índice.
 */
@Entity('instituciones')
export class Institucion extends EntidadBase {
  @Column({ name: 'diseno_credencial_qr', type: 'jsonb', nullable: true })
  disenoCredencialQr!: Record<string, unknown> | null;

  @Column({ name: 'nombre', type: 'varchar', length: 160 })
  nombre!: string;

  @Column({
    name: 'codigo_modular',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  codigoModular!: string | null;

  @Column({ name: 'ruc', type: 'varchar', length: 11, nullable: true })
  ruc!: string | null;

  /** Zona horaria del colegio; las fechas se guardan en UTC y se muestran aquí. */
  @Column({
    name: 'zona_horaria',
    type: 'varchar',
    length: 40,
    default: 'America/Lima',
  })
  zonaHoraria!: string;

  @Column({ name: 'hora_entrada', type: 'time', nullable: true })
  horaEntrada!: string | null;

  @Column({ name: 'hora_salida', type: 'time', nullable: true })
  horaSalida!: string | null;

  @Column({ name: 'moneda', type: 'char', length: 3, default: 'PEN' })
  moneda!: string;

  /** El logo del colegio, en el almacén de archivos; nulo es el escudo por defecto. */
  @Column({ name: 'logo_archivo_id', type: 'uuid', nullable: true })
  logoArchivoId!: string | null;

  @Column({ name: 'logo_oscuro_archivo_id', type: 'uuid', nullable: true })
  logoOscuroArchivoId!: string | null;

  @Column({ name: 'marca_sidebar_svg', type: 'text', nullable: true })
  marcaSidebarSvg!: string | null;

  /** Nombre que firma las boletas como director o directora del colegio. */
  @Column({
    name: 'director_nombre',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  directorNombre!: string | null;

  /** Datos que se imprimen en comprobantes y sirven para consultas de pago. */
  @Column({
    name: 'direccion_fiscal',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  direccionFiscal!: string | null;

  @Column({ name: 'pais', type: 'varchar', length: 80, nullable: true })
  pais!: string | null;

  @Column({
    name: 'correo_soporte',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  correoSoporte!: string | null;

  @Column({
    name: 'telefono_soporte',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  telefonoSoporte!: string | null;

  /** Con qué diseño se imprimen las libretas. */
  @Column({
    name: 'plantilla_boleta',
    type: 'varchar',
    length: 40,
    default: 'base',
  })
  plantillaBoleta!: string;

  /** El plan contratado: lo fija Kooaly según el contrato y el colegio solo lo lee. */
  @Column({
    name: 'plan',
    type: 'varchar',
    length: 20,
    default: 'personalizado',
  })
  plan!: PlanInstitucion;
}

export type PlanInstitucion = 'mensual' | 'anual' | 'personalizado';

@Entity('sedes')
export class Sede extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId!: string;

  @Column({ name: 'nombre', type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ name: 'direccion', type: 'varchar', length: 200, nullable: true })
  direccion!: string | null;
}

export type CodigoNivel = 'inicial' | 'primaria' | 'secundaria';

/**
 * Nivel educativo. Es catálogo fijo del sistema peruano, pero va en tabla y no
 * en enum porque los grados cuelgan de él con clave foránea.
 */
@Entity('niveles')
export class Nivel extends EntidadBase {
  @Column({ name: 'codigo', type: 'varchar', length: 20, unique: true })
  codigo!: CodigoNivel;

  @Column({ name: 'nombre', type: 'varchar', length: 40 })
  nombre!: string;

  /** Para ordenar: inicial, primaria, secundaria. */
  @Column({ name: 'orden', type: 'int' })
  orden!: number;
}

/**
 * Grado dentro de un nivel. El aula concreta —«4.º B, turno mañana»— vive en
 * `matricula`; aquí solo está el peldaño abstracto.
 */
@Entity('grados')
@Unique('uq_grado_por_nivel', ['nivelId', 'numero'])
@Check('ck_grado_numero', '"numero" BETWEEN 1 AND 6')
export class Grado extends EntidadBase {
  @Column({ name: 'nivel_id', type: 'uuid' })
  nivelId!: string;

  @ManyToOne(() => Nivel, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'nivel_id' })
  nivel?: Nivel;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'nombre', type: 'varchar', length: 60 })
  nombre!: string;
}
