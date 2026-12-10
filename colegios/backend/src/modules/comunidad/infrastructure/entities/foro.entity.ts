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

@Entity('foro_categorias')
export class ForoCategoria extends EntidadBase {
  @Column({ name: 'nombre', type: 'varchar', length: 60, unique: true })
  nombre!: string;

  /** `materia` agrupa por área; `tipo` por naturaleza del hilo (duda, aviso…). */
  @Column({ name: 'grupo', type: 'varchar', length: 15 })
  grupo!: 'materia' | 'tipo';

  @Column({ name: 'color', type: 'varchar', length: 30, nullable: true })
  color!: string | null;
}

@Entity('foro_posts')
@Index('ix_post_actividad', ['creadoEn'])
export class ForoPost extends EntidadBase {
  @Column({ name: 'autor_id', type: 'uuid' })
  autorId!: string;

  /** El aula dueña del post: el foro es privado por aula, no del colegio entero. */
  @Index()
  @Column({ name: 'aula_id', type: 'uuid' })
  aulaId!: string;

  @ManyToOne(() => Aula, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'aula_id' })
  aula?: Aula;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  @Column({ name: 'cuerpo', type: 'text' })
  cuerpo!: string;

  /**
   * Recuento de votos, mantenido por el disparador de `foro_votos`.
   *
   * Se guarda porque ordenar el listado por votos exige contarlos, y contar
   * sobre la tabla de votos en cada carga del foro no aguanta. El disparador
   * es lo que impide que se desincronice.
   */
  @Column({ name: 'votos', type: 'int', default: 0 })
  votos!: number;

  @Column({ name: 'respuestas_cuenta', type: 'int', default: 0 })
  respuestasCuenta!: number;

  @Column({ name: 'fijado', type: 'boolean', default: false })
  fijado!: boolean;

  @Column({ name: 'cerrado', type: 'boolean', default: false })
  cerrado!: boolean;
}

@Entity('foro_post_categorias')
@Unique('uq_post_categoria', ['postId', 'categoriaId'])
export class ForoPostCategoria extends EntidadBase {
  @Index()
  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @ManyToOne(() => ForoPost, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post?: ForoPost;

  @Column({ name: 'categoria_id', type: 'uuid' })
  categoriaId!: string;
}

@Entity('foro_respuestas')
@Index('ix_respuesta_post', ['postId', 'creadoEn'])
export class ForoRespuesta extends EntidadBase {
  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @ManyToOne(() => ForoPost, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post?: ForoPost;

  @Column({ name: 'autor_id', type: 'uuid' })
  autorId!: string;

  @Column({ name: 'cuerpo', type: 'text' })
  cuerpo!: string;

  /** Para anidar respuestas dentro del hilo. */
  @Column({ name: 'responde_a_id', type: 'uuid', nullable: true })
  respondeAId!: string | null;

  @Column({ name: 'votos', type: 'int', default: 0 })
  votos!: number;
}

/**
 * Voto de un usuario.
 *
 * El único por usuario y objetivo es lo que impide votar varias veces lo
 * mismo; cambiar de opinión actualiza la fila en lugar de sumar otra.
 */
@Entity('foro_votos')
@Unique('uq_voto', ['usuarioId', 'objetivoTipo', 'objetivoId'])
@Check('ck_voto_valor', '"valor" IN (-1, 1)')
export class ForoVoto extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'objetivo_tipo', type: 'varchar', length: 12 })
  objetivoTipo!: 'post' | 'respuesta';

  @Index()
  @Column({ name: 'objetivo_id', type: 'uuid' })
  objetivoId!: string;

  @Column({ name: 'valor', type: 'int' })
  valor!: number;
}
