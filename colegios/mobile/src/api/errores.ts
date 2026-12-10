/**
 * Los errores de la API, con el mismo contrato que en la web
 * (`packages/api/src/errores.ts`).
 *
 * La interfaz ramifica por `codigo` y no por el estado HTTP: el estado dice
 * qué pasó en el transporte; el código, qué pasó en el dominio.
 */
export type CodigoError =
  | 'NO_ENCONTRADO'
  | 'CONFLICTO'
  | 'REGLA_VIOLADA'
  | 'NO_AUTORIZADO'
  | 'SIN_PERMISO'
  | 'DATOS_INVALIDOS'
  | 'DEPENDENCIA_CAIDA'
  | 'ERROR_INTERNO'
  | 'SIN_CONEXION';

export interface CuerpoError {
  codigo: CodigoError;
  mensaje: string;
  detalles?: Record<string, unknown>;
  peticionId: string | null;
}

export class ErrorApi extends Error {
  readonly codigo: CodigoError;
  readonly estado: number;
  readonly detalles?: Record<string, unknown>;
  readonly peticionId: string | null;

  constructor(cuerpo: CuerpoError, estado: number) {
    super(cuerpo.mensaje);
    this.name = 'ErrorApi';
    this.codigo = cuerpo.codigo;
    this.estado = estado;
    this.detalles = cuerpo.detalles;
    this.peticionId = cuerpo.peticionId;
  }

  /** El servidor no respondió: sin red, backend apagado o IP equivocada. */
  static sinConexion(): ErrorApi {
    return new ErrorApi(
      {
        codigo: 'SIN_CONEXION',
        mensaje: 'No se pudo contactar con el servidor',
        peticionId: null,
      },
      0,
    );
  }

  /**
   * El servidor contestó bien pero con algo que no es JSON: una página de un
   * proxy, un portal cautivo de wifi. No es falta de red.
   */
  static ilegible(estado: number, peticionId: string | null): ErrorApi {
    return new ErrorApi(
      {
        codigo: 'ERROR_INTERNO',
        mensaje: 'El servidor respondió algo que no se pudo leer',
        peticionId,
      },
      estado,
    );
  }
}

/** Mensaje corto para enseñar en pantalla; los mismos textos que la web. */
export function mensajeAmable(error: unknown): string {
  if (!(error instanceof ErrorApi)) return 'Ocurrió un error inesperado';

  switch (error.codigo) {
    case 'SIN_CONEXION':
      return '¡Estamos presentando problemas de conexión! Revisa tu red o vuelve a intentarlo más tarde.';
    case 'SIN_PERMISO':
      return 'No tienes permiso para ver esto';
    case 'NO_ENCONTRADO':
      return 'No encontramos lo que buscabas';
    case 'DEPENDENCIA_CAIDA':
      return 'El servicio no está disponible ahora mismo. Vuelve a intentarlo.';
    default:
      return error.message;
  }
}
