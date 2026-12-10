import type { NextFunction, Request, Response } from 'express';
import { v7 as uuidv7 } from 'uuid';
import {
  conContexto,
  type ContextoPeticion,
} from '../contexto/contexto-peticion';

/**
 * Abre el contexto de la petición.
 *
 * Es middleware y no interceptor a propósito. Nest ejecuta los interceptores
 * *después* de los guardas, así que un 401 del guarda de autenticación —o una
 * ruta que no existe, que ni siquiera entra en la cadena— se resolvían sin
 * contexto abierto y salían con `peticionId: null`. Justo los dos casos que
 * uno quiere poder rastrear en el registro.
 *
 * El middleware corre antes que todo eso, incluso antes del enrutado, de modo
 * que toda respuesta lleva identificador. El actor todavía no se conoce aquí
 * —lo resuelve el guarda— y por eso el contexto se completa después.
 */
export function middlewareContexto(
  peticion: Request,
  respuesta: Response,
  siguiente: NextFunction,
): void {
  /* Si el balanceador ya puso un identificador, se respeta: así una traza
     cruza el proxy y el backend con el mismo hilo. */
  const cabecera = peticion.headers['x-request-id'];
  const peticionId =
    typeof cabecera === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(cabecera)
      ? cabecera
      : uuidv7();

  respuesta.setHeader('x-request-id', peticionId);

  const contexto: ContextoPeticion = {
    peticionId,
    usuarioId: null,
    institucionId: null,
    ip: peticion.ip ?? null,
    agente: peticion.headers['user-agent'] ?? null,
  };

  conContexto(contexto, () => siguiente());
}
