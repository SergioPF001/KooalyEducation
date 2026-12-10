import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { EntidadBase } from '../../../../shared/database/entidad-base';

export type CodigoRol =
  | 'alumno'
  | 'docente'
  | 'apoderado'
  | 'admin'
  | 'tesoreria'
  /** Un módulo del panel delegado: `admin_aulas`, `admin_pagos`… */
  | `admin_${string}`;

/** Rol: lo que alguien *puede hacer*. Sobre *quién* lo decide el alcance. */
@Entity('roles')
export class Rol extends EntidadBase {
  @Column({ name: 'codigo', type: 'varchar', length: 30, unique: true })
  codigo!: CodigoRol;

  @Column({ name: 'nombre', type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ name: 'descripcion', type: 'varchar', length: 200, nullable: true })
  descripcion!: string | null;
}

/**
 * Permiso con la forma `recurso:accion` —`nota:calificar`, `pago:registrar`—.
 *
 * Se separa de los roles para que administración pueda tener acceso a
 * tesorería sin acceso a notas: el permiso es por recurso y acción, no un
 * bloque indivisible por cargo.
 */
@Entity('permisos')
@Unique('uq_permiso', ['recurso', 'accion'])
export class Permiso extends EntidadBase {
  @Column({ name: 'recurso', type: 'varchar', length: 40 })
  recurso!: string;

  @Column({ name: 'accion', type: 'varchar', length: 40 })
  accion!: string;

  @Column({ name: 'descripcion', type: 'varchar', length: 200, nullable: true })
  descripcion!: string | null;

  get codigo(): string {
    return `${this.recurso}:${this.accion}`;
  }
}

@Entity('rol_permisos')
@Unique('uq_rol_permiso', ['rolId', 'permisoId'])
export class RolPermiso extends EntidadBase {
  @Index()
  @Column({ name: 'rol_id', type: 'uuid' })
  rolId!: string;

  @ManyToOne(() => Rol, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rol_id' })
  rol?: Rol;

  @Column({ name: 'permiso_id', type: 'uuid' })
  permisoId!: string;

  @ManyToOne(() => Permiso, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permiso_id' })
  permiso?: Permiso;
}
