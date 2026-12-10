/**
 * Errores del dominio.
 *
 * El dominio no conoce HTTP: lanza estos errores y es el filtro de la capa de
 * interfaz quien decide el código de respuesta. Así las mismas reglas sirven
 * cuando el caso de uso se invoca desde una cola o desde una prueba, donde no
 * hay petición ninguna a la que responder.
 */

/** Códigos estables; el portal puede ramificar por ellos sin leer el mensaje. */
export type CodigoError =
  | 'NO_ENCONTRADO'
  | 'CONFLICTO'
  | 'REGLA_VIOLADA'
  | 'NO_AUTORIZADO'
  | 'SIN_PERMISO'
  | 'DATOS_INVALIDOS'
  | 'DEPENDENCIA_CAIDA';

export abstract class ErrorDominio extends Error {
  abstract readonly codigo: CodigoError;

  /** Datos que el cliente puede usar para componer el mensaje; nunca internos. */
  readonly detalles?: Readonly<Record<string, unknown>>;

  protected constructor(mensaje: string, detalles?: Record<string, unknown>) {
    super(mensaje);
    this.name = new.target.name;
    this.detalles = detalles;
    Error.captureStackTrace?.(this, new.target);
  }
}

/** El recurso no existe, o el actor no tiene alcance sobre él —no se distingue. */
export class NoEncontrado extends ErrorDominio {
  readonly codigo = 'NO_ENCONTRADO' as const;

  constructor(recurso: string, id?: string) {
    super(id ? `No existe ${recurso} con id ${id}` : `No existe ${recurso}`, {
      recurso,
      id,
    });
  }
}

/** Choca con algo que ya está: un único, un estado incompatible. */
export class Conflicto extends ErrorDominio {
  readonly codigo = 'CONFLICTO' as const;

  constructor(mensaje: string, detalles?: Record<string, unknown>) {
    super(mensaje, detalles);
  }
}

/** Invariante de negocio incumplida: la nota fuera de escala, la ventana cerrada. */
export class ReglaViolada extends ErrorDominio {
  readonly codigo = 'REGLA_VIOLADA' as const;

  constructor(mensaje: string, detalles?: Record<string, unknown>) {
    super(mensaje, detalles);
  }
}

/** Falta identificarse. */
export class NoAutorizado extends ErrorDominio {
  readonly codigo = 'NO_AUTORIZADO' as const;

  constructor(mensaje = 'Necesitas iniciar sesión') {
    super(mensaje);
  }
}

/** Está identificado pero no le corresponde. */
export class SinPermiso extends ErrorDominio {
  readonly codigo = 'SIN_PERMISO' as const;

  constructor(
    mensaje = 'No tienes permiso para esta acción',
    detalles?: Record<string, unknown>,
  ) {
    super(mensaje, detalles);
  }
}

/** Entrada mal formada que no atrapó la validación del borde. */
export class DatosInvalidos extends ErrorDominio {
  readonly codigo = 'DATOS_INVALIDOS' as const;

  constructor(mensaje: string, detalles?: Record<string, unknown>) {
    super(mensaje, detalles);
  }
}

/** Un servicio externo del que dependemos no respondió. */
export class DependenciaCaida extends ErrorDominio {
  readonly codigo = 'DEPENDENCIA_CAIDA' as const;

  constructor(servicio: string, causa?: unknown) {
    super(`El servicio ${servicio} no está disponible`, {
      servicio,
      causa: String(causa),
    });
  }
}
