import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Grado } from '../../../institucion/infrastructure/entities/catalogo.entity';

/** Área curricular: Matemática, Comunicación, Ciencia y Tecnología… */
@Entity('areas')
export class Area extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid', nullable: true })
  institucionId!: string | null;
  /* Único entre las vigentes, con un índice parcial de la migración: uno de
     columna impediría volver a crear un área que se borró. */
  @Column({ name: 'nombre', type: 'varchar', length: 80 })
  nombre!: string;

  /** Clave del color en el sistema de diseño de los portales. */
  @Column({ name: 'codigo_color', type: 'varchar', length: 30, nullable: true })
  codigoColor!: string | null;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}

/** Curso de un grado concreto: «Matemática de 4.º de primaria». */
@Entity('cursos')
/* Único entre los vigentes: un curso eliminado no reserva su código. */
@Index('uq_curso_codigo_vigente', ['institucionId', 'codigo'], {
  unique: true,
  where: '"eliminado_en" IS NULL',
})
@Check('ck_curso_horas', '"horas_semanales" > 0')
export class Curso extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid', nullable: true })
  institucionId!: string | null;
  @Index()
  @Column({ name: 'area_id', type: 'uuid' })
  areaId!: string;

  @ManyToOne(() => Area, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'area_id' })
  area?: Area;

  @Column({ name: 'grado_id', type: 'uuid' })
  gradoId!: string;

  @ManyToOne(() => Grado, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'grado_id' })
  grado?: Grado;

  @Column({ name: 'codigo', type: 'varchar', length: 30 })
  codigo!: string;

  @Column({ name: 'nombre', type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ name: 'horas_semanales', type: 'int', default: 2 })
  horasSemanales!: number;
}

/**
 * Competencia del currículo nacional.
 *
 * Es la unidad que se califica de verdad en el sistema peruano: la libreta no
 * dice «Matemática: 15», dice qué competencia alcanzó y en qué nivel de logro.
 */
@Entity('competencias')
export class Competencia extends EntidadBase {
  @Index()
  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId!: string;

  @ManyToOne(() => Curso, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'curso_id' })
  curso?: Curso;

  @Column({ name: 'codigo', type: 'varchar', length: 30 })
  codigo!: string;

  @Column({ name: 'descripcion', type: 'text' })
  descripcion!: string;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}

/**
 * Criterio de evaluación de una competencia.
 *
 * Los pesos de los criterios de una misma competencia suman 100. No se impone
 * con una restricción de tabla porque durante la edición el total pasa
 * necesariamente por estados intermedios; se valida al guardar el conjunto.
 */
@Entity('criterios')
@Check('ck_criterio_peso', '"peso" >= 0 AND "peso" <= 100')
export class Criterio extends EntidadBase {
  @Index()
  @Column({ name: 'competencia_id', type: 'uuid' })
  competenciaId!: string;

  @ManyToOne(() => Competencia, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'competencia_id' })
  competencia?: Competencia;

  @Column({ name: 'descripcion', type: 'text' })
  descripcion!: string;

  @Column({ name: 'peso', type: 'numeric', precision: 5, scale: 2, default: 0 })
  peso!: string;

  @Column({ name: 'orden', type: 'int', default: 0 })
  orden!: number;
}
