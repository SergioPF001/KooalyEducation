import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { NoAutorizado, SinPermiso } from '../common/errores/errores-dominio';
import { completarActor } from '../common/contexto/contexto-peticion';
import { ServicioSesionSegura } from './servicio-sesion-segura';
import {
  CLAVE_PERMISOS,
  CLAVE_PERSONAL,
  CLAVE_PUBLICO,
  CLAVE_ROLES,
} from './decoradores';
import type { Actor } from './actor';

/** Lo que va firmado dentro del token de acceso. */
export interface CargaToken {
  sub: string;
  ins: string;
  roles: string[];
  permisos: string[];
  alu: string | null;
  doc: string | null;
  apo: string | null;
  sid: string;
  fid: string;
  /** Cuenta de dirección; falta en los tokens emitidos antes de existir. */
  sup?: boolean;
}

/**
 * Proyección de claims para consumidores internos. No valida sesión ni
 * autorización; las peticiones deben pasar por ServicioSesionSegura.
 */
export function actorDesdeToken(carga: CargaToken): Actor {
  return {
    usuarioId: carga.sub,
    institucionId: carga.ins,
    roles: carga.roles,
    permisos: new Set(carga.permisos),
    alumnoId: carga.alu,
    docenteId: carga.doc,
    apoderadoId: carga.apo,
    superAdmin: carga.sup === true,
  };
}

interface PeticionConActor extends Request {
  actor?: Actor;
  usuario?: { id: string; institucionId: string };
}

/**
 * Verifica el token y resuelve el actor.
 *
 * Protege por defecto: sin `@Publico()` el endpoint exige un JWT firmado,
 * sesión vigente y cuenta activa. Los roles y permisos se consultan al momento,
 * para que una revocación no espere a que caduque el token.
 */
@Injectable()
export class GuardiaAutenticacion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sesiones: ServicioSesionSegura,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    if (contexto.getType() !== 'http') return true;
    const esPublico = this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (esPublico) return true;

    const peticion = contexto.switchToHttp().getRequest<PeticionConActor>();
    const token = this.extraerToken(peticion);
    if (!token) throw new NoAutorizado();

    const actor = await this.sesiones.verificar(token);

    peticion.actor = actor;
    peticion.usuario = {
      id: actor.usuarioId,
      institucionId: actor.institucionId,
    };
    /* De aquí lo toman `creado_por` y la auditoría, que no reciben la petición. */
    completarActor(actor.usuarioId, actor.institucionId);

    this.exigirPersonal(contexto, actor);
    this.exigirRoles(contexto, actor);
    this.exigirPermisos(contexto, actor);

    return true;
  }

  private extraerToken(peticion: Request): string | null {
    /* En navegador manda la cookie HttpOnly. `Bearer` se mantiene solo para
       clientes nativos, que guardarán el JWT en Keychain/Keystore y no pueden
       aprovechar una cookie del navegador. */
    const cookies = peticion.cookies as Record<string, string> | undefined;
    const cookie = cookies?.kooaly_at;
    if (cookie) return cookie;

    const cabecera = peticion.headers.authorization;
    if (!cabecera?.startsWith('Bearer ')) return null;
    return cabecera.slice(7).trim() || null;
  }

  private exigirPersonal(contexto: ExecutionContext, actor: Actor): void {
    const soloPersonal = this.reflector.getAllAndOverride<boolean>(
      CLAVE_PERSONAL,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (!soloPersonal) return;

    if (!actor.roles.some((r) => r !== 'alumno' && r !== 'apoderado')) {
      throw new SinPermiso('Tu rol no permite esta acción');
    }
  }

  private exigirRoles(contexto: ExecutionContext, actor: Actor): void {
    const requeridos = this.reflector.getAllAndOverride<string[]>(CLAVE_ROLES, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!requeridos?.length) return;

    if (!requeridos.some((r) => actor.roles.includes(r))) {
      throw new SinPermiso('Tu rol no permite esta acción', { requeridos });
    }
  }

  private exigirPermisos(contexto: ExecutionContext, actor: Actor): void {
    const requeridos = this.reflector.getAllAndOverride<string[]>(
      CLAVE_PERMISOS,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (!requeridos?.length) return;

    const faltan = requeridos.filter((p) => !actor.permisos.has(p));
    if (faltan.length > 0) {
      throw new SinPermiso('No tienes permiso para esta acción', { faltan });
    }
  }
}
