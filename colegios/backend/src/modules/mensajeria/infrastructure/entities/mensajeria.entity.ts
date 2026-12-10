import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

export type TipoConversacion = 'directa' | 'grupo';

@Entity('conversaciones')
@Index('ix_conversacion_actividad', ['ultimoMensajeEn'])
export class Conversacion extends EntidadBase {
  @Column({ name: 'tipo', type: 'varchar', length: 10 })
  tipo!: TipoConversacion;

  /** Solo en grupo; una conversación directa se titula con el otro nombre. */
  @Column({ name: 'titulo', type: 'varchar', length: 120, nullable: true })
  titulo!: string | null;

  /** Ancla opcional: el aula o el curso del que nace la conversación. */
  @Column({
    name: 'contexto_tipo',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  contextoTipo!: string | null;

  @Column({ name: 'contexto_id', type: 'uuid', nullable: true })
  contextoId!: string | null;

  /** Ordena la lista de chats sin tener que mirar los mensajes. */
  @Column({ name: 'ultimo_mensaje_en', type: 'timestamptz', nullable: true })
  ultimoMensajeEn!: Date | null;
}

/**
 * Participante de una conversación.
 *
 * La lectura se guarda como marca de agua (`leidoHasta`) y no como una fila
 * por mensaje leído: esa tabla crecería con el producto de mensajes por
 * participantes, que en un colegio son millones de filas para responder algo
 * tan simple como «cuántos sin leer».
 */
@Entity('conversacion_participantes')
@Unique('uq_participante', ['conversacionId', 'usuarioId'])
@Index('ix_participante_usuario', ['usuarioId'])
export class ConversacionParticipante extends EntidadBase {
  @Column({ name: 'conversacion_id', type: 'uuid' })
  conversacionId!: string;

  @ManyToOne(() => Conversacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversacion_id' })
  conversacion?: Conversacion;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'leido_hasta', type: 'timestamptz', nullable: true })
  leidoHasta!: Date | null;

  @Column({ name: 'silenciada', type: 'boolean', default: false })
  silenciada!: boolean;

  /**
   * Bloqueado por este participante.
   *
   * Corta el envío en este sentido: quien bloquea deja de poder escribir en
   * ese hilo. No se le oculta lo ya dicho —un colegio necesita el historial de
   * lo que se habló con una familia— ni se le avisa al otro lado.
   */
  @Column({ name: 'bloqueada', type: 'boolean', default: false })
  bloqueada!: boolean;

  @Column({ name: 'archivada', type: 'boolean', default: false })
  archivada!: boolean;

  /** Salir de un grupo conserva el historial en lugar de borrar la fila. */
  @Column({ name: 'salio_en', type: 'timestamptz', nullable: true })
  salioEn!: Date | null;
}

@Entity('mensajes')
@Index('ix_mensaje_conversacion', ['conversacionId', 'enviadoEn'])
export class Mensaje extends EntidadBase {
  @Column({ name: 'conversacion_id', type: 'uuid' })
  conversacionId!: string;

  @ManyToOne(() => Conversacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversacion_id' })
  conversacion?: Conversacion;

  @Column({ name: 'autor_id', type: 'uuid' })
  autorId!: string;

  @Column({ name: 'cuerpo', type: 'text' })
  cuerpo!: string;

  /** Para responder a un mensaje concreto dentro del hilo. */
  @Column({ name: 'responde_a_id', type: 'uuid', nullable: true })
  respondeAId!: string | null;

  @Column({ name: 'enviado_en', type: 'timestamptz' })
  enviadoEn!: Date;

  @Column({ name: 'editado_en', type: 'timestamptz', nullable: true })
  editadoEn!: Date | null;
}

@Entity('mensaje_adjuntos')
export class MensajeAdjunto extends EntidadBase {
  @Index()
  @Column({ name: 'mensaje_id', type: 'uuid' })
  mensajeId!: string;

  @ManyToOne(() => Mensaje, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'mensaje_id' })
  mensaje?: Mensaje;

  @Column({ name: 'archivo_id', type: 'uuid' })
  archivoId!: string;
}
