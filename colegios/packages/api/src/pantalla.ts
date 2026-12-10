import { useSyncExternalStore } from "react";

/**
 * Lo que la pantalla deja ver, para decisiones que dependen de ello —marcar un
 * chat como leído solo si de verdad está a la vista—. Se leen del navegador y
 * se actualizan solos: girar el teléfono, ensanchar la ventana o cambiar de
 * pestaña.
 */

/** El corte `lg` de Tailwind: desde aquí la lista y el hilo van lado a lado. */
const ANCHO_LG = "(min-width: 1024px)";

function suscribirAncho(avisar: () => void) {
  const consulta = window.matchMedia(ANCHO_LG);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/** Si la ventana mide al menos `lg`. */
export function usePantallaAncha(): boolean {
  return useSyncExternalStore(
    suscribirAncho,
    () => window.matchMedia(ANCHO_LG).matches,
    () => true,
  );
}

function suscribirVisibilidad(avisar: () => void) {
  document.addEventListener("visibilitychange", avisar);
  return () => document.removeEventListener("visibilitychange", avisar);
}

/** Si la pestaña está al frente: con otra pestaña delante nadie está leyendo. */
export function usePestanaVisible(): boolean {
  return useSyncExternalStore(
    suscribirVisibilidad,
    () => document.visibilityState === "visible",
    () => true,
  );
}
