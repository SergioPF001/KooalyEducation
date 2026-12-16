import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';

export type Rol = 'cliente' | 'asesor' | 'admin';

export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  telefono: string | null;
  rol: Rol;
}

/**
 * En producción lleva el prefijo `__Host-`: el navegador solo la acepta por
 * HTTPS y de este mismo dominio, así que ningún subdominio puede plantar la
 * suya. En desarrollo (http) ese prefijo no funciona.
 */
export const cookieSesion = (esProduccion: boolean) =>
  esProduccion ? '__Host-kooaly_sesion' : 'kooaly_empresa_sesion';

export type PeticionConUsuario = Request & { usuario?: Usuario; sesionId?: string };

/** El token viaja solo en la cookie; en la base queda su huella. */
export const nuevoToken = () => randomBytes(32).toString('base64url');
export const huella = (token: string) => createHash('sha256').update(token).digest('hex');

export const esEquipo = (u: Pick<Usuario, 'rol'>) => u.rol === 'asesor' || u.rol === 'admin';

/** La ruta no exige sesión (ingreso, registro, IPN de Izipay…). */
export const Publico = () => SetMetadata('publico', true);

/** Solo estos roles pasan. Sin el decorador, basta con tener sesión. */
export const Roles = (...roles: Rol[]) => SetMetadata('roles', roles);

/** El equipo interno de Kooaly: asesores y administradores. */
export const SoloEquipo = () => Roles('asesor', 'admin');

export const UsuarioActual = createParamDecorator((_dato: unknown, ctx: ExecutionContext): Usuario => {
  const usuario = ctx.switchToHttp().getRequest<PeticionConUsuario>().usuario;
  if (!usuario) throw new Error('UsuarioActual en una ruta pública');
  return usuario;
});
