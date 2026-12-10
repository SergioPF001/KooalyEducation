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
import { Entrega } from '../../../entregas/infrastructure/entities/entrega.entity';

/** Nivel de logro del sistema peruano, derivado de la nota vigesimal. */
export type Logro = 'AD' | 'A' | 'B' | 'C';

export const NOTA_MAXIMA = 20;
export const NOTA_APROBATORIA = 11;

/**
 * Convierte una nota de 0 a 20 en su nivel de logro.
 *
 * Los cortes son los del currículo nacional: C en proceso inicial, B en
 * proceso, A logro esperado y AD logro destacado. Se deriva y no se guarda
 * para que no puedan contradecirse.
 */
export function logroDe(nota: number): Logro {
  if (nota >= 18) return 'AD';
  if (nota >= NOTA_APROBATORIA) return 'A';
  if (nota >= 8) return 'B';
  return 'C';
}

/**
 * Calificación de una entrega.
 *
 * Una por entrega. Corregir una nota actualiza esta fila y vuelve a emitir el
 * evento, que es lo que recalcula el consolidado y avisa de nuevo.
 */
@Entity('calificaciones')
@Check('ck_calificacion_nota', '"nota" >= 0 AND "nota" <= 20')
export class Calificacion extends EntidadBase {
  @Column({ name: 'entrega_id', type: 'uuid', unique: true })
  entregaId!: string;

  @ManyToOne(() => Entrega, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entrega_id' })
  entrega?: Entrega;

  @Column({ name: 'calificado_por', type: 'uuid', nullable: true })
  calificadoPor!: string | null;

  /** Usuario que calificó, incluido un administrador sin perfil docente. */
  @Index()
  @Column({ name: 'calificado_por_usuario_id', type: 'uuid', nullable: true })
  calificadoPorUsuarioId!: string | null;

  @Column({ name: 'nota', type: 'numeric', precision: 4, scale: 2 })
  nota!: string;

  @Column({ name: 'retroalimentacion', type: 'text', nullable: true })
  retroalimentacion!: string | null;

  /** Títulos de los criterios que el docente marcó como logrados. */
  @Column({
    name: 'criterios_cumplidos',
    type: 'jsonb',
    default: () => `'[]'::jsonb`,
  })
  criteriosCumplidos!: string[];

  @Column({ name: 'calificado_en', type: 'timestamptz' })
  calificadoEn!: Date;

  get logro(): Logro {
    return logroDe(Number(this.nota));
  }
}

/** Nota de un criterio concreto de la rúbrica. */
@Entity('calificacion_criterios')
@Unique('uq_calif_criterio', ['calificacionId', 'actividadCriterioId'])
@Check('ck_calif_criterio_nota', '"nota" >= 0 AND "nota" <= 20')
export class CalificacionCriterio extends EntidadBase {
  @Index()
  @Column({ name: 'calificacion_id', type: 'uuid' })
  calificacionId!: string;

  @ManyToOne(() => Calificacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'calificacion_id' })
  calificacion?: Calificacion;

  @Column({ name: 'actividad_criterio_id', type: 'uuid' })
  actividadCriterioId!: string;

  @Column({ name: 'nota', type: 'numeric', precision: 4, scale: 2 })
  nota!: string;

  @Column({ name: 'comentario', type: 'text', nullable: true })
  comentario!: string | null;
}

/**
 * Consolidado del periodo: la nota que ve la familia en la libreta.
 *
 * Es un modelo de lectura, derivado de las calificaciones. Se guarda en vez de
 * calcularse al vuelo porque lo piden los dos mil usuarios en la misma semana
 * y recorrer todas las entregas de un bimestre por cada consulta no aguanta.
 *
 * Lo recalcula el consumidor de `EntregaCalificada`, y deja de hacerlo cuando
 * el periodo se cierra: lo que va al acta tiene que ser estable.
 */
@Entity('notas_periodo')
@Unique('uq_nota_periodo', [
  'matriculaId',
  'cursoId',
  'periodoId',
  'competenciaId',
])
@Index('ix_nota_periodo_matricula', ['matriculaId', 'periodoId'])
@Check('ck_nota_periodo_valor', '"nota" >= 0 AND "nota" <= 20')
export class NotaPeriodo extends EntidadBase {
  @Column({ name: 'matricula_id', type: 'uuid' })
  matriculaId!: string;

  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId!: string;

  @Column({ name: 'periodo_id', type: 'uuid' })
  periodoId!: string;

  /** Nulo = promedio del curso; con valor = nota de esa competencia. */
  @Column({ name: 'competencia_id', type: 'uuid', nullable: true })
  competenciaId!: string | null;

  @Column({ name: 'nota', type: 'numeric', precision: 4, scale: 2 })
  nota!: string;

  @Column({ name: 'logro', type: 'char', length: 2 })
  logro!: Logro;

  @Column({ name: 'calculado_en', type: 'timestamptz' })
  calculadoEn!: Date;
}
