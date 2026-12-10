/**
 * Paginación por cursor.
 *
 * `OFFSET` se degrada justo donde más crece la tabla —mensajes y
 * notificaciones—, porque la base tiene que recorrer y descartar todo lo
 * anterior. El cursor apunta a la última fila leída y la consulta sigue desde
 * ahí, con coste constante.
 *
 * El desempate por `id` es obligatorio: dos mensajes con el mismo instante
 * saltarían o se repetirían entre páginas si solo se ordenara por fecha.
 */

export interface Cursor {
  /** Instante de la última fila devuelta. */
  readonly fecha: Date;
  /** Desempate estable cuando dos filas comparten instante. */
  readonly id: string;
}

export interface PaginaCursor<T> {
  readonly datos: readonly T[];
  /** Null cuando no queda nada más que leer. */
  readonly siguiente: string | null;
}

export interface ConsultaCursor {
  readonly limite: number;
  readonly cursor?: string;
}

const LIMITE_POR_DEFECTO = 30;
const LIMITE_MAXIMO = 100;

/** Acota lo que pide el cliente; un límite abierto es una denegación de servicio. */
export function normalizarLimite(limite?: number): number {
  if (!limite || !Number.isFinite(limite) || limite < 1)
    return LIMITE_POR_DEFECTO;
  return Math.min(Math.trunc(limite), LIMITE_MAXIMO);
}

/** Serializa el cursor en algo opaco: el cliente no debe componerlo a mano. */
export function codificarCursor(cursor: Cursor): string {
  return Buffer.from(
    `${cursor.fecha.toISOString()}|${cursor.id}`,
    'utf8',
  ).toString('base64url');
}

/** Un cursor manipulado se trata como ausente, no como error. */
export function decodificarCursor(crudo?: string): Cursor | null {
  if (!crudo) return null;
  try {
    const [fecha, id] = Buffer.from(crudo, 'base64url')
      .toString('utf8')
      .split('|');
    if (!fecha || !id) return null;
    const instante = new Date(fecha);
    return Number.isNaN(instante.getTime()) ? null : { fecha: instante, id };
  } catch {
    return null;
  }
}

/**
 * Arma la página a partir de las filas leídas.
 *
 * Se pide siempre una fila de más que el límite: si llega, es que hay página
 * siguiente. Evita la consulta de conteo, que en estas tablas cuesta más que
 * la propia lectura.
 */
export function armarPagina<T>(
  filas: readonly T[],
  limite: number,
  aCursor: (fila: T) => Cursor,
): PaginaCursor<T> {
  const hayMas = filas.length > limite;
  const datos = hayMas ? filas.slice(0, limite) : filas;
  const ultima = datos[datos.length - 1];

  return {
    datos,
    siguiente: hayMas && ultima ? codificarCursor(aCursor(ultima)) : null,
  };
}
