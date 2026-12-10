/**
 * El aviso de «algo cambió» entre el socket y las consultas abiertas.
 *
 * En la web viaja como evento de `window`; React Native no tiene `window`, así
 * que es un conjunto de oyentes en memoria con el mismo contrato: el aviso
 * lleva los temas de la ráfaga y cada consulta decide si le interesan.
 */

/** El prefijo del tipo de evento del backend: `calificacion.entrega_calificada` → `calificacion`. */
export type TemaSincronizacion =
  | 'matricula'
  | 'personas'
  | 'programacion'
  | 'curriculo'
  | 'actividades'
  | 'entregas'
  | 'calificacion'
  | 'asistencia'
  | 'contenido'
  | 'tesoreria'
  | 'mensajeria'
  | 'comunidad'
  | 'institucion'
  | 'resenas';

export function temaDe(tipo: string): TemaSincronizacion {
  return tipo.split('.')[0] as TemaSincronizacion;
}

/** `null` = recargar todo: la app volvió del segundo plano y pudo perderse avisos. */
type Oyente = (temas: readonly TemaSincronizacion[] | null) => void;

const oyentes = new Set<Oyente>();

export function alSincronizar(oyente: Oyente): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function avisarSincronizacion(
  temas: readonly TemaSincronizacion[] | null,
): void {
  for (const oyente of oyentes) oyente(temas);
}
