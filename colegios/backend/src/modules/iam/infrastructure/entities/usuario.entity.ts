import { Column, Entity, Index, OneToMany } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';
import { columnaCifrada } from '../../../../shared/seguridad/cifrado-datos';
import { UsuarioRol } from './usuario-rol.entity';

export type EstadoUsuario = 'activo' | 'suspendido' | 'egresado';
export type TipoDocumento = 'DNI' | 'CE' | 'PASAPORTE';

/**
 * Cuenta de acceso.
 *
 * Un usuario no «es» un rol: los roles cuelgan aparte y con vigencia, porque
 * en un colegio se solapan. La tutora de 4.º B es docente, es tutora y puede
 * ser además apoderada de un alumno del mismo colegio; con un campo `rol` esa
 * persona necesitaría tres cuentas y tres contraseñas.
 */
@Entity('usuarios')
@Index('ix_usuario_institucion', ['institucionId'])
export class Usuario extends EntidadBase {
  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId!: string;

  /**
   * `citext` para que el correo no distinga mayúsculas sin ensuciar cada
   * consulta con `LOWER()`, que además impediría usar el índice. El único es
   * parcial sobre los no eliminados: una baja libera el correo.
   */
  @Column({ name: 'email', type: 'citext' })
  email!: string;

  @Column({ name: 'hash_contrasena', type: 'varchar', length: 255 })
  hashContrasena!: string;

  @Column({ name: 'nombres', type: 'varchar', length: 120 })
  nombres!: string;

  @Column({ name: 'apellidos', type: 'varchar', length: 120 })
  apellidos!: string;

  @Column({ name: 'doc_tipo', type: 'varchar', length: 12, nullable: true })
  docTipo!: TipoDocumento | null;

  /* Cifrados en reposo (`cifrado-datos.ts`). El DNI se busca por su huella:
     el cifrado es aleatorio y dos cifrados del mismo número no coinciden. */
  @Column({ name: 'doc_numero', type: 'text', nullable: true, transformer: columnaCifrada })
  docNumero!: string | null;

  @Column({ name: 'doc_numero_huella', type: 'char', length: 64, nullable: true })
  docNumeroHuella!: string | null;

  @Column({ name: 'telefono', type: 'text', nullable: true, transformer: columnaCifrada })
  telefono!: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl!: string | null;

  @Column({ name: 'estado', type: 'varchar', length: 20, default: 'activo' })
  estado!: EstadoUsuario;

  @Column({ name: 'ultimo_acceso_en', type: 'timestamptz', nullable: true })
  ultimoAccesoEn!: Date | null;

  /**
   * Obliga a cambiar la contraseña en el próximo acceso. Se usa al dar de alta
   * una cuenta desde administración, donde la contraseña inicial la conoce
   * quien la creó.
   */
  @Column({ name: 'debe_cambiar_contrasena', type: 'boolean', default: false })
  debeCambiarContrasena!: boolean;

  /** Atributo privilegiado administrado fuera de los formularios de perfil. */
  @Column({ name: 'es_super_admin', type: 'boolean', default: false })
  esSuperAdmin!: boolean;

  /**
   * Verificación en dos pasos por correo, a elección de la cuenta. Solo
   * decide en las cuentas de aula —alumnos, docentes y apoderados—: el
   * personal con acceso administrativo la tiene siempre. Ver
   * `politicaDosPasos`.
   */
  @Column({ name: 'dos_pasos_activo', type: 'boolean', default: true })
  dosPasosActivo!: boolean;

  /** Correo de aviso al entrar desde una IP que la cuenta nunca usó. */
  @Column({ name: 'avisos_inicio_sesion', type: 'boolean', default: true })
  avisosInicioSesion!: boolean;

  @OneToMany(() => UsuarioRol, (ur) => ur.usuario)
  roles?: UsuarioRol[];

  get nombreCompleto(): string {
    return `${this.nombres} ${this.apellidos}`;
  }

  get puedeIngresar(): boolean {
    return this.estado === 'activo' && this.eliminadoEn === null;
  }
}
