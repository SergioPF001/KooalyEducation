import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { Usuario } from './usuario.entity';
import { Rol } from './rol.entity';

/**
 * Rol de un usuario, con vigencia.
 *
 * El año lectivo importa: un docente contratado solo para 2026 deja de serlo
 * en 2027 sin que nadie tenga que acordarse de quitarle el rol, y el histórico
 * conserva que en 2026 sí lo era —lo que hace falta para explicar quién puso
 * una nota de ese año.
 *
 * Nulo en `anioLectivoId` significa permanente: el personal administrativo no
 * se recontrata cada año.
 */
@Entity('usuario_roles')
@Index('ix_usuario_rol_usuario', ['usuarioId'])
export class UsuarioRol extends EntidadBase {
  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @ManyToOne(() => Usuario, (u) => u.roles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  @Column({ name: 'rol_id', type: 'uuid' })
  rolId!: string;

  @ManyToOne(() => Rol, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'rol_id' })
  rol?: Rol;

  @Column({ name: 'anio_lectivo_id', type: 'uuid', nullable: true })
  anioLectivoId!: string | null;

  @Column({ name: 'desde', type: 'date' })
  desde!: string;

  /** Nulo mientras siga vigente. */
  @Column({ name: 'hasta', type: 'date', nullable: true })
  hasta!: string | null;

  vigenteEn(fecha: Date): boolean {
    const dia = fecha.toISOString().slice(0, 10);
    return this.desde <= dia && (this.hasta === null || this.hasta >= dia);
  }
}
