import { Check, Column, Entity, Index, OneToMany, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Periodo } from './periodo.entity';

/** Un año no se cierra hasta que todos sus periodos están cerrados. */
export type EstadoAnio = 'planificado' | 'activo' | 'cerrado';

/** En qué se divide el año. */
export const TIPOS_PERIODO = ['bimestre', 'trimestre', 'semestre'] as const;
export type TipoPeriodo = (typeof TIPOS_PERIODO)[number];

/**
 * Año lectivo: el eje temporal de todo el sistema.
 *
 * Matrícula, asignación docente, horario, notas y cargos cuelgan de aquí. Sin
 * este eje, el histórico se corrompe en la primera promoción: un alumno que
 * repite o cambia de sección pisaría sus propios datos del año anterior.
 */
@Entity('anios_lectivos')
@Unique('uq_anio_por_institucion', ['institucionId', 'anio'])
@Check('ck_anio_fechas', '"termina_en" > "inicia_en"')
export class AnioLectivo extends EntidadBase {
  @Index()
  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId!: string;

  @Column({ name: 'anio', type: 'int' })
  anio!: number;

  @Column({ name: 'inicia_en', type: 'date' })
  iniciaEn!: string;

  @Column({ name: 'termina_en', type: 'date' })
  terminaEn!: string;

  @Column({
    name: 'estado',
    type: 'varchar',
    length: 20,
    default: 'planificado',
  })
  estado!: EstadoAnio;

  @Column({
    name: 'tipo_periodo',
    type: 'varchar',
    length: 20,
    default: 'bimestre',
  })
  tipoPeriodo!: TipoPeriodo;

  @OneToMany(() => Periodo, (p) => p.anioLectivo)
  periodos?: Periodo[];

  /** Solo el año activo admite escrituras académicas. */
  get admiteEscritura(): boolean {
    return this.estado === 'activo';
  }
}
