import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

/** Nunca se deduce confianza de Host/X-Forwarded-Host: los controla el cliente. */
export function origenPermitido(
  origen: string | undefined,
  permitidos: readonly string[],
): boolean {
  return typeof origen === 'string' && permitidos.includes(origen);
}

/**
 * El `Origin` que React Native pone por su cuenta al abrir un WebSocket: la
 * dirección de la propia API (Android lo deduce de la URL en
 * `WebSocketModule.getDefaultOrigin`; iOS, SocketRocket, igual). Con la lista
 * de CORS, la app no conectaba nunca al canal en vivo.
 *
 * Solo se acepta sin cookies. El secuestro de un socket (CSWSH) necesita que el
 * navegador mande sola la sesión; aquí no viaja nada de forma ambiental y la
 * sesión llega explícita en `auth.token`, que se verifica igual que siempre.
 * Tampoco se deduce confianza del Host: una página de otro sitio no puede fijar
 * su `Origin`, y uno igual al de la API solo lo tiene la propia API.
 */
export function origenPropioSinCookies(
  origen: string | undefined,
  host: string | undefined,
  cookie: string | undefined,
): boolean {
  if (!origen || !host || cookie) return false;
  try {
    const url = new URL(origen);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.host === host.toLowerCase()
    );
  } catch {
    return false;
  }
}

const LECTURAS = new Set(['GET', 'HEAD', 'OPTIONS']);
const COOKIE_SESION = /(?:^|;\s*)kooaly_(?:at|rt)=/;

/** SameSite no sustituye la comprobación de origen (subdominios, login CSRF). */
export function proteccionOrigen(permitidos: readonly string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origen = req.get('origin');
    const rechazar = () => {
      res.status(403).json({
        codigo: 'SIN_PERMISO',
        mensaje: 'Origen de petición no permitido',
      });
    };
    if (origen !== undefined && !origenPermitido(origen, permitidos)) {
      rechazar();
      return;
    }
    if (
      !LECTURAS.has(req.method) &&
      COOKIE_SESION.test(req.headers.cookie ?? '') &&
      !origen
    ) {
      let referente: string | undefined;
      try {
        referente = new URL(req.get('referer') ?? '').origin;
      } catch {
        /* Sin origen comprobable. */
      }
      if (!origenPermitido(referente, permitidos)) {
        rechazar();
        return;
      }
    }
    next();
  };
}

const CLAVES_PROHIBIDAS = new Set(['__proto__', 'prototype', 'constructor']);

/** Esquema estructural adicional a los DTO. No muta contraseñas ni HTML legítimo.
 * El HTML enriquecido se sanea con allowlist en el dominio de contenido; React
 * escapa el texto plano. Un esquema de entrada no sustituye el escape de salida.
 */
export function entradaEstructuralValida(valor: unknown): boolean {
  const pendientes: Array<{ valor: unknown; profundidad: number }> = [
    { valor, profundidad: 0 },
  ];
  let nodos = 0;
  while (pendientes.length) {
    const actual = pendientes.pop()!;
    if (++nodos > 20_000 || actual.profundidad > 16) return false;
    const dato = actual.valor;
    if (dato === null || dato === undefined || typeof dato === 'boolean')
      continue;
    if (typeof dato === 'string') {
      if (dato.length > 200_000 || dato.includes('\0')) return false;
      continue;
    }
    if (typeof dato === 'number') {
      if (!Number.isFinite(dato)) return false;
      continue;
    }
    if (typeof dato !== 'object') return false;
    if (
      !Array.isArray(dato) &&
      Object.getPrototypeOf(dato) !== Object.prototype &&
      Object.getPrototypeOf(dato) !== null
    )
      return false;
    const entradas = Object.entries(dato);
    if (entradas.length > 5_000) return false;
    for (const [clave, hijo] of entradas) {
      if (
        clave.length > 128 ||
        CLAVES_PROHIBIDAS.has(clave) ||
        clave.includes('\0')
      )
        return false;
      pendientes.push({ valor: hijo, profundidad: actual.profundidad + 1 });
    }
  }
  return true;
}

const entrada = z.custom<unknown>(entradaEstructuralValida);
const consulta = z
  .record(z.string().max(128), z.string().max(4_096))
  .refine(entradaEstructuralValida);

export function validarEntradaHttp(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (
    !entrada.safeParse(req.body).success ||
    !consulta.safeParse(req.query).success ||
    Object.keys(req.query).length > 100
  ) {
    res.status(400).json({
      codigo: 'DATOS_INVALIDOS',
      mensaje: 'Estructura de entrada no válida o demasiado grande',
    });
    return;
  }
  next();
}

/** Body-parser adjunta el cuerpo rechazado al error: nunca se devuelve ni registra. */
export function errorDeEntrada(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const tipo = (error as { type?: string })?.type;
  if (
    tipo === 'entity.too.large' ||
    tipo === 'entity.parse.failed' ||
    tipo === 'parameters.too.many'
  ) {
    res.status(tipo === 'entity.too.large' ? 413 : 400).json({
      codigo: 'DATOS_INVALIDOS',
      mensaje: 'Cuerpo de petición inválido o demasiado grande',
    });
    return;
  }
  next(error);
}
