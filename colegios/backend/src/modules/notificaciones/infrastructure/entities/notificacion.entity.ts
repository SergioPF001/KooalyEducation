import { Column, Entity, Index, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

export type TipoNotificacion =
  | 'nueva_actividad'
  | 'entrega_recibida'
  | 'nota_disponible'
  | 'falta_registrada'
  | 'pago_pendiente'
  | 'pago_registrado'
  | 'mensaje_nuevo'
  | 'aviso_general';

/**
 * Notificación en la bandeja del usuario.
 *
 * La vista al abrir el portal y el aviso en vivo salen de esta misma tabla:
 * el despachador la escribe y *luego* la empuja por WebSocket. Si el usuario
 * no estaba conectado, la encontrará aquí al entrar, y nunca puede pasar que
 * el aviso emergente diga una cosa y la bandeja otra.
 */
@Entity('notificaciones')
@Index('ix_notificacion_usuario', ['usuarioId', 'creadoEn'])
export class Notificacion extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'tipo', type: 'varchar', length: 30 })
  tipo!: TipoNotificacion;

  @Column({ name: 'titulo', type: 'varchar', length: 200 })
  titulo!: string;

  @Column({ name: 'cuerpo', type: 'text', nullable: true })
  cuerpo!: string | null;

  /** Ruta del portal a la que lleva al pulsarla. */
  @Column({ name: 'enlace', type: 'varchar', length: 300, nullable: true })
  enlace!: string | null;

  @Column({ name: 'leida_en', type: 'timestamptz', nullable: true })
  leidaEn!: Date | null;

  /**
   * De qué evento nació.
   *
   * Es lo que hace idempotente al reparto: la bandeja de salida entrega *al
   * menos una vez*, así que sin esta marca un fallo de red duplicaría el aviso
   * en la bandeja del apoderado.
   */
  @Column({ name: 'origen_evento_id', type: 'uuid', nullable: true })
  origenEventoId!: string | null;
}

@Entity('preferencias_notificacion')
@Unique('uq_preferencia', ['usuarioId', 'tipo'])
export class PreferenciaNotificacion extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'tipo', type: 'varchar', length: 30 })
  tipo!: TipoNotificacion;

  @Column({ name: 'in_app', type: 'boolean', default: true })
  inApp!: boolean;

  @Column({ name: 'correo', type: 'boolean', default: false })
  correo!: boolean;

  @Column({ name: 'push', type: 'boolean', default: false })
  push!: boolean;
}
