/**
 * El punto único por donde pasa todo fallo que la app atrapa, hermano de
 * `packages/api/src/fallos.ts`.
 *
 * Una pantalla que se rompe o una consulta que falla por un error de
 * programación terminan aquí. Hoy solo van a la consola (en desarrollo, al
 * aviso rojo de Expo); cuando haya monitoreo —Sentry tiene SDK para Expo—, se
 * conecta con `alReportarFallo` y ninguna pantalla cambia.
 */

type OyenteFallo = (error: unknown, contexto: string) => void;
const oyentes = new Set<OyenteFallo>();

export function alReportarFallo(oyente: OyenteFallo): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function reportarFallo(error: unknown, contexto: string): void {
  console.error(`[kooaly] ${contexto}`, error);
  for (const oyente of oyentes) {
    /* Un oyente roto no puede tirar la pantalla que intentaba salvar. */
    try {
      oyente(error, contexto);
    } catch {
      /* sin salida: ya se dejó en la consola */
    }
  }
}
