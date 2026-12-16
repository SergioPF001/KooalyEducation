/**
 * Los planes que se compran en línea y lo que cuestan. El precio sale siempre
 * de aquí: el navegador solo dice qué plan eligió.
 *
 * La landing muestra estos mismos importes (`empresa/landing/src/planes.ts`):
 * si cambias uno, cambia los dos. El plan Personalizado se conversa con un
 * asesor y entra por la solicitud.
 */
export const CATALOGO = {
  mensual: { nombre: 'Mensual', ciclo: 'mensual', monto: 400, periodo: 'al mes', cubre: '1 mes' },
  anual: { nombre: 'Anual', ciclo: 'anual', monto: 4000, periodo: 'al año', cubre: '1 año' },
} as const;

export type PlanEnLinea = keyof typeof CATALOGO;
export const PLANES_EN_LINEA = Object.keys(CATALOGO) as PlanEnLinea[];
