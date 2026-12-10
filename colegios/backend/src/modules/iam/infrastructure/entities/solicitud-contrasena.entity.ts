import { Column, Entity, Index } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

/**
 * Alguien pidió que le restablezcan la contraseña.
 *
 * Guarda el correo tal como se escribió, no el usuario: la solicitud existe
 * aunque el correo no corresponda a ninguna cuenta, porque el portal responde
 * lo mismo en los dos casos. Distinguirlos de cara afuera permitiría averiguar
 * quién tiene cuenta en el colegio probando direcciones.
 */
@Entity('solicitudes_contrasena')
export class SolicitudContrasena extends EntidadBase {
  @Index()
  @Column({ name: 'email', type: 'citext' })
  email!: string;

  /** Nulo si el correo no corresponde a ninguna cuenta. */
  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId!: string | null;

  /** De dónde llegó; ayuda a distinguir una petición real de un barrido. */
  @Column({ name: 'ip', type: 'varchar', length: 45, nullable: true })
  ip!: string | null;

  @Column({ name: 'atendida_en', type: 'timestamptz', nullable: true })
  atendidaEn!: Date | null;

  @Column({ name: 'atendida_por', type: 'uuid', nullable: true })
  atendidaPor!: string | null;

  get estaPendiente(): boolean {
    return this.atendidaEn === null;
  }
}
