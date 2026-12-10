import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import type { TipoEvento } from './evento-dominio';

/**
 * Bandeja de salida.
 *
 * La fila se escribe en la misma transacción que el cambio de negocio. Si la
 * transacción se deshace, el evento desaparece con ella; si se confirma, el
 * evento queda garantizado aunque el proceso muera acto seguido, porque el
 * despachador lo encontrará al volver.
 *
 * No hereda de `EntidadBase`: no es una entidad de negocio, no se borra
 * lógicamente y no necesita `actualizado_por`.
 */
@Entity('outbox_eventos')
@Index('ix_outbox_pendientes', ['publicadoEn', 'ocurridoEn'])
export class OutboxEvento {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'tipo', type: 'varchar', length: 80 })
  tipo!: TipoEvento;

  @Column({ name: 'agregado_tipo', type: 'varchar', length: 60 })
  agregadoTipo!: string;

  @Column({ name: 'agregado_id', type: 'uuid' })
  agregadoId!: string;

  @Column({ name: 'carga', type: 'jsonb' })
  carga!: Record<string, unknown>;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId!: string | null;

  @Column({ name: 'ocurrido_en', type: 'timestamptz' })
  ocurridoEn!: Date;

  /** Nulo mientras está pendiente; es lo que consulta el despachador. */
  @Column({ name: 'publicado_en', type: 'timestamptz', nullable: true })
  publicadoEn!: Date | null;

  @Column({ name: 'intentos', type: 'int', default: 0 })
  intentos!: number;

  /** Cuándo volver a intentarlo; retroceso exponencial tras cada fallo. */
  @Column({ name: 'reintentar_en', type: 'timestamptz', nullable: true })
  reintentarEn!: Date | null;

  @Column({ name: 'ultimo_error', type: 'text', nullable: true })
  ultimoError!: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;
}
