import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Observable } from 'rxjs';
import type { PeticionConUsuario, Rol } from '../auth/sesion';

/**
 * Por quién se habla con la base. PostgreSQL lo usa en sus políticas (RLS) para
 * decidir qué filas existen: un cliente solo tiene las suyas, aunque una
 * consulta olvide filtrar por dueño. Sin contexto no hay ninguna.
 */
export interface Contexto {
  rol: Rol | 'sistema' | '';
  usuarioId: string | null;
}

const NADIE: Contexto = { rol: '', usuarioId: null };
export const SISTEMA: Contexto = { rol: 'sistema', usuarioId: null };

const almacen = new AsyncLocalStorage<Contexto>();

export const contextoActual = (): Contexto => almacen.getStore() ?? NADIE;
export const conContexto = <T>(contexto: Contexto, trabajo: () => T): T => almacen.run(contexto, trabajo);

/**
 * Salta el aislamiento por filas. Solo para lo que no pertenece a una sesión
 * —el ingreso, los avisos de Izipay, los recordatorios— o para lo que el
 * servidor ya comprobó y el usuario no puede hacer por su cuenta, como dar un
 * cobro por pagado. Cada uso es una excepción: que se note al leer el código.
 */
export const comoSistema = <T>(trabajo: () => T): T => almacen.run(SISTEMA, trabajo);

/** Corre después de la guardia: el usuario ya está comprobado contra la base. */
@Injectable()
export class InterceptorContexto implements NestInterceptor {
  intercept(ctx: ExecutionContext, siguiente: CallHandler): Observable<unknown> {
    const usuario = ctx.switchToHttp().getRequest<PeticionConUsuario>().usuario;
    const contexto: Contexto = usuario ? { rol: usuario.rol, usuarioId: usuario.id } : NADIE;
    return new Observable((s) => conContexto(contexto, () => siguiente.handle().subscribe(s)));
  }
}
