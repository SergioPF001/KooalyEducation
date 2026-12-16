import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CONFIG, type Config } from '../config';
import { AuthService } from './auth.service';
import { cookieSesion, type PeticionConUsuario, type Rol } from './sesion';

/**
 * Guardia global: toda ruta exige sesión salvo las marcadas con `@Publico()`,
 * y las marcadas con `@Roles()` exigen además uno de esos roles.
 */
@Injectable()
export class GuardiaSesion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const objetivos = [ctx.getHandler(), ctx.getClass()];
    const publico = this.reflector.getAllAndOverride<boolean>('publico', objetivos);
    const peticion = ctx.switchToHttp().getRequest<PeticionConUsuario>();
    const token = (peticion.cookies as Record<string, string> | undefined)?.[
      cookieSesion(this.config.esProduccion)
    ];

    const sesion = token ? await this.auth.sesionDe(token) : null;
    if (sesion) {
      peticion.usuario = sesion.usuario;
      peticion.sesionId = sesion.sesionId;
    }
    if (publico) return true;
    if (!sesion) throw new UnauthorizedException('Inicia sesión para continuar');

    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>('roles', objetivos);
    if (roles && !roles.includes(sesion.usuario.rol)) {
      throw new ForbiddenException('No tienes acceso a esta sección');
    }
    return true;
  }
}
