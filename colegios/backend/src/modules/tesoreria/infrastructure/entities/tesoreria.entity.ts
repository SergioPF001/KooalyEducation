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
import { Matricula } from '../../../matricula/infrastructure/entities/matricula.entity';

export type Periodicidad = 'mensual' | 'anual' | 'unica';

/**
 * Concepto cobrable: pensión, matrícula, materiales.
 *
 * El precio lleva vigencia porque cambia entre años y los cargos históricos
 * tienen que seguir explicándose con el precio que estaba vigente cuando se
 * emitieron. Sin eso, subir la pensión reescribiría el pasado.
 */
@Entity('conceptos_cobrables')
@Check('ck_concepto_monto', '"monto_base" >= 0')
export class ConceptoCobrable extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid', nullable: true })
  institucionId!: string | null;
  @Column({ name: 'nombre', type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ name: 'periodicidad', type: 'varchar', length: 15 })
  periodicidad!: Periodicidad;

  @Column({ name: 'monto_base', type: 'numeric', precision: 12, scale: 2 })
  montoBase!: string;

  @Column({ name: 'moneda', type: 'char', length: 3, default: 'PEN' })
  moneda!: string;

  @Column({ name: 'vigente_desde', type: 'date' })
  vigenteDesde!: string;

  @Column({ name: 'vigente_hasta', type: 'date', nullable: true })
  vigenteHasta!: string | null;
}

@Entity('becas')
@Check('ck_beca_descuento', '"descuento_pct" >= 0 AND "descuento_pct" <= 100')
export class Beca extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid', nullable: true })
  institucionId!: string | null;

  @Column({ name: 'nombre', type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ name: 'descuento_pct', type: 'numeric', precision: 5, scale: 2 })
  descuentoPct!: string;

  @Column({ name: 'descripcion', type: 'varchar', length: 300, nullable: true })
  descripcion!: string | null;
}

@Entity('becas_asignadas')
export class BecaAsignada extends EntidadBase {
  @Index()
  @Column({ name: 'matricula_id', type: 'uuid' })
  matriculaId!: string;

  @ManyToOne(() => Matricula, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matricula_id' })
  matricula?: Matricula;

  @Column({ name: 'beca_id', type: 'uuid' })
  becaId!: string;

  @Column({ name: 'desde', type: 'date' })
  desde!: string;

  @Column({ name: 'hasta', type: 'date', nullable: true })
  hasta!: string | null;

  /** Documento que respalda la beca; se pide en auditoría. */
  @Column({ name: 'resolucion', type: 'varchar', length: 120, nullable: true })
  resolucion!: string | null;
}

export type EstadoCargo =
  | 'pendiente'
  | 'parcial'
  | 'pagado'
  | 'vencido'
  | 'anulado';

/**
 * Cargo: lo que un alumno debe por un concepto en un mes.
 *
 * `montoNeto` es lo exigible tras el descuento de beca. El estado se deriva de
 * las aplicaciones de pago y no se escribe a mano desde fuera: dejarlo suelto
 * es la vía directa a que la deuda deje de cuadrar.
 */
@Entity('cargos')
@Unique('uq_cargo', ['matriculaId', 'conceptoId', 'periodoMes'])
@Index('ix_cargo_vencimiento', ['matriculaId', 'venceEn'])
@Check(
  'ck_cargo_montos',
  '"monto" >= 0 AND "descuento" >= 0 AND "monto_neto" >= 0',
)
export class Cargo extends EntidadBase {
  @Column({ name: 'matricula_id', type: 'uuid' })
  matriculaId!: string;

  @ManyToOne(() => Matricula, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matricula_id' })
  matricula?: Matricula;

  @Column({ name: 'concepto_id', type: 'uuid' })
  conceptoId!: string;

  /** Primer día del mes al que corresponde; null en los conceptos únicos. */
  @Column({ name: 'periodo_mes', type: 'date', nullable: true })
  periodoMes!: string | null;

  @Column({ name: 'monto', type: 'numeric', precision: 12, scale: 2 })
  monto!: string;

  @Column({
    name: 'descuento',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  descuento!: string;

  @Column({ name: 'monto_neto', type: 'numeric', precision: 12, scale: 2 })
  montoNeto!: string;

  @Column({ name: 'moneda', type: 'char', length: 3, default: 'PEN' })
  moneda!: string;

  @Column({ name: 'vence_en', type: 'date' })
  venceEn!: string;

  @Column({ name: 'estado', type: 'varchar', length: 15, default: 'pendiente' })
  estado!: EstadoCargo;
}

@Entity('medios_pago')
export class MedioPago extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid', nullable: true })
  institucionId!: string | null;

  @Column({ name: 'codigo', type: 'varchar', length: 30 })
  codigo!: string;

  @Column({ name: 'nombre', type: 'varchar', length: 60 })
  nombre!: string;
}

export type EstadoPago = 'confirmado' | 'anulado';

/**
 * Pago recibido.
 *
 * `idempotencyKey` es lo que impide el cobro doble: si la red falla tras
 * cobrar pero antes de responder, el reintento del portal trae la misma clave
 * y la base rechaza el duplicado en lugar de cobrar otra vez.
 */
@Entity('pagos')
@Index('ix_pago_matricula', ['matriculaId'])
@Check('ck_pago_monto', '"monto" > 0')
export class Pago extends EntidadBase {
  @Column({ name: 'matricula_id', type: 'uuid' })
  matriculaId!: string;

  @Column({ name: 'monto', type: 'numeric', precision: 12, scale: 2 })
  monto!: string;

  @Column({ name: 'moneda', type: 'char', length: 3, default: 'PEN' })
  moneda!: string;

  @Column({ name: 'medio_pago_id', type: 'uuid' })
  medioPagoId!: string;

  @Column({ name: 'referencia', type: 'varchar', length: 60, nullable: true })
  referencia!: string | null;

  @Column({ name: 'pagado_en', type: 'timestamptz' })
  pagadoEn!: Date;

  @Column({ name: 'registrado_por', type: 'uuid', nullable: true })
  registradoPor!: string | null;

  @Column({
    name: 'estado',
    type: 'varchar',
    length: 15,
    default: 'confirmado',
  })
  estado!: EstadoPago;

  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: 100,
    nullable: true,
    unique: true,
  })
  idempotencyKey!: string | null;
}

/**
 * Aplicación de un pago a un cargo.
 *
 * Es la tabla que hace que las cuentas cuadren en los casos raros: un pago
 * parcial, un adelanto, o un depósito que cubre dos meses. Sin ella habría que
 * asumir que un pago salda exactamente un cargo, y a la primera transferencia
 * por un importe redondo la deuda deja de cuadrar.
 */
@Entity('pago_aplicaciones')
@Unique('uq_pago_cargo', ['pagoId', 'cargoId'])
@Check('ck_aplicacion_monto', '"monto" > 0')
export class PagoAplicacion extends EntidadBase {
  @Index()
  @Column({ name: 'pago_id', type: 'uuid' })
  pagoId!: string;

  @ManyToOne(() => Pago, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pago_id' })
  pago?: Pago;

  @Index()
  @Column({ name: 'cargo_id', type: 'uuid' })
  cargoId!: string;

  @ManyToOne(() => Cargo, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cargo_id' })
  cargo?: Cargo;

  @Column({ name: 'monto', type: 'numeric', precision: 12, scale: 2 })
  monto!: string;
}

@Entity('comprobantes')
@Unique('uq_comprobante', ['serie', 'numero'])
export class Comprobante extends EntidadBase {
  @Column({ name: 'pago_id', type: 'uuid' })
  pagoId!: string;

  @ManyToOne(() => Pago, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pago_id' })
  pago?: Pago;

  @Column({ name: 'tipo', type: 'varchar', length: 15 })
  tipo!: 'boleta' | 'factura';

  @Column({ name: 'serie', type: 'varchar', length: 10 })
  serie!: string;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'emitido_en', type: 'timestamptz' })
  emitidoEn!: Date;

  @Column({ name: 'archivo_id', type: 'uuid', nullable: true })
  archivoId!: string | null;
}
