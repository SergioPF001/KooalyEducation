import {
  SetMetadata,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import type { Actor } from './actor';

export const CLAVE_PUBLICO = 'autorizacion:publico';
export const CLAVE_PERMISOS = 'autorizacion:permisos';
export const CLAVE_ROLES = 'autorizacion:roles';

/**
 * Marca un endpoint como abierto.
 *
 * El guarda protege por defecto: hay que declarar lo público, no lo privado.
 * Al revés —proteger solo lo marcado— cualquier endpoint nuevo nace abierto,
 * y el olvido no se nota hasta que alguien lo encuentra.
 */
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);

/** Exige permisos concretos, en forma `recurso:accion`. Se piden todos. */
export const Permisos = (...permisos: string[]) =>
  SetMetadata(CLAVE_PERMISOS, permisos);

/** Exige pertenecer a alguno de estos roles. */
export const Roles = (...roles: string[]) => SetMetadata(CLAVE_ROLES, roles);

/** Inyecta el actor ya resuelto en el argumento del controlador. */
export const ActorActual = createParamDecorator(
  (_dato: unknown, ctx: ExecutionContext): Actor => {
    const peticion = ctx.switchToHttp().getRequest<{ actor?: Actor }>();
    if (!peticion.actor) {
      throw new Error(
        'No hay actor en la petición: el endpoint debería estar tras GuardiaAutenticacion.',
      );
    }
    return peticion.actor;
  },
);
