import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { AnioLectivo } from './anio-lectivo.entity';

/**
 * Periodo del año: un bimestre, un trimestre o un semestre, según cómo divida
 * el colegio su año (`AnioLectivo.tipoPeriodo`). Cuántos hay y sus fechas los
 * fija el colegio desde Configuración.
 *
 * El número es único entre los vigentes del año, con un índice parcial de la
 * migración `PeriodosConfigurables`.
 *
 * `cerradoEn` es lo que congela las notas. Una vez puesto, el consolidado del
 * periodo deja de recalcularse aunque se corrija una entrega: lo que va al acta
 * tiene que ser estable, y una nota que cambia sola después del cierre es un
 * problema con la familia y con el ministerio.
 */
@Entity('periodos')
@Check('ck_periodo_numero', '"numero" >= 1')
@Check('ck_periodo_fechas', '"termina_en" > "inicia_en"')
export class Periodo extends EntidadBase {
  @Column({ name: 'anio_lectivo_id', type: 'uuid' })
  anioLectivoId!: string;

  @ManyToOne(() => AnioLectivo, (a) => a.periodos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'anio_lectivo_id' })
  anioLectivo?: AnioLectivo;

  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'nombre', type: 'varchar', length: 40 })
  nombre!: string;

  @Column({ name: 'inicia_en', type: 'date' })
  iniciaEn!: string;

  @Column({ name: 'termina_en', type: 'date' })
  terminaEn!: string;

  /** Nulo mientras admite notas; con valor, el acta ya está firmada. */
  @Column({ name: 'cerrado_en', type: 'timestamptz', nullable: true })
  cerradoEn!: Date | null;

  get estaCerrado(): boolean {
    return this.cerradoEn !== null;
  }
}
