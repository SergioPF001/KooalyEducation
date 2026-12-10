import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { actorActual } from '../common/contexto/contexto-peticion';

/**
 * Base de toda tabla de negocio.
 *
 * El identificador es UUID v7, generado en la aplicación y no por la base. Dos
 * razones: v7 lleva el instante en los bits altos, así que las inserciones caen
 * al final del índice en lugar de repartirse por todo el árbol —que es lo que
 * hace lento a v4 cuando la tabla crece—; y generarlo en la aplicación permite
 * construir el grafo de objetos y sus eventos antes de tocar la base.
 */
export abstract class EntidadBase {
  @PrimaryColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn!: Date;

  /** Quién lo creó. Nulo en semillas y tareas de fondo, que no tienen actor. */
  @Column({ name: 'creado_por', type: 'uuid', nullable: true })
  creadoPor!: string | null;

  /**
   * Borrado lógico. TypeORM excluye estas filas de las consultas salvo que se
   * pidan expresamente, y los únicos son parciales sobre esta columna para que
   * un correo liberado por una baja pueda volver a usarse.
   */
  @DeleteDateColumn({
    name: 'eliminado_en',
    type: 'timestamptz',
    nullable: true,
  })
  eliminadoEn!: Date | null;

  @BeforeInsert()
  protected asignarIdentidad(): void {
    this.id ??= uuidv7();
    this.creadoPor ??= actorActual();
  }
}
