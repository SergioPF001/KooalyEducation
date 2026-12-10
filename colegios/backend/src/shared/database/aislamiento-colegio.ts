import type { EntityManager } from 'typeorm';
import { contextoActual } from '../common/contexto/contexto-peticion';

/**
 * Lo que necesita la RLS por colegio (migración `AislamientoPorColegio`) para
 * saber de qué colegio es quien consulta.
 *
 * El valor se fija con `set_config(..., true)`: vive lo que la transacción.
 * Con PgBouncer en modo transacción una variable de sesión pasaría de un
 * cliente a otro, que es exactamente la fuga que la RLS quiere impedir.
 */

/** Las tablas con política `aislamiento_colegio`. */
export const TABLAS_AISLADAS = [
  'ajustes_cobro',
  'anios_lectivos',
  'anuncios_portal',
  'areas',
  'becas',
  'conceptos_cobrables',
  'cursos',
  'medios_pago',
  'nexa_conversaciones',
  'pagos_en_linea',
  'sedes',
  'usuarios',
] as const;

const MENCIONA_TABLA_AISLADA = new RegExp(
  `\\b(?:${TABLAS_AISLADAS.join('|')})\\b`,
  'i',
);

/** El colegio de quien hace la petición; nulo sin sesión o en procesos de fondo. */
export function colegioEnContexto(): string | null {
  return contextoActual()?.institucionId ?? null;
}

/**
 * Si la sentencia lee o escribe alguna tabla con RLS. Las demás no necesitan
 * el contexto, y así no pagan la transacción que lo transporta.
 */
export function tocaTablaAislada(sql: string): boolean {
  return MENCIONA_TABLA_AISLADA.test(sql);
}

export async function fijarColegio(
  gestor: Pick<EntityManager, 'query'>,
  institucionId: string,
): Promise<void> {
  await gestor.query(`SELECT set_config('app.institucion_id', $1, true)`, [
    institucionId,
  ]);
}
