import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Usuario } from './usuario.entity';

/**
 * Sesión abierta: un token de refresco vivo.
 *
 * El token nunca se guarda en claro, igual que una contraseña: quien lea la
 * tabla no debe poder suplantar a nadie.
 *
 * `familiaId` implementa la detección de robo. Al refrescar, el token viejo se
 * revoca y se emite otro de la misma familia. Si alguien presenta un token ya
 * revocado, o bien es un atacante con una copia o bien es el usuario legítimo
 * cuyo token fue robado y usado antes; en cualquiera de los dos casos no se
 * sabe cuál es cuál, así que se corta la familia entera y ambos vuelven a
 * identificarse.
 */
@Entity('sesiones_acceso')
@Index('ix_sesion_usuario', ['usuarioId'])
@Index('ix_sesion_familia', ['familiaId'])
export class SesionAcceso extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  /** Agrupa la cadena de refrescos que nace de un mismo inicio de sesión. */
  @Column({ name: 'familia_id', type: 'uuid' })
  familiaId!: string;

  @Column({ name: 'token_hash', type: 'varchar', length: 255, unique: true })
  tokenHash!: string;

  @Column({ name: 'expira_en', type: 'timestamptz' })
  expiraEn!: Date;

  @Column({ name: 'revocado_en', type: 'timestamptz', nullable: true })
  revocadoEn!: Date | null;

  /** Por qué se revocó; distingue un cierre normal de un robo detectado. */
  @Column({
    name: 'motivo_revocacion',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  motivoRevocacion!:
    | 'cierre'
    | 'rotacion'
    | 'robo_detectado'
    | 'admin'
    | 'contrasena'
    | 'suspension'
    | null;

  @Column({ name: 'ip', type: 'varchar', length: 60, nullable: true })
  ip!: string | null;

  @Column({ name: 'agente', type: 'varchar', length: 300, nullable: true })
  agente!: string | null;

  get estaVigente(): boolean {
    return this.revocadoEn === null && this.expiraEn > new Date();
  }
}
