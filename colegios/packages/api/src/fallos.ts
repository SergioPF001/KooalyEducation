/**
 * El punto único por donde pasa todo fallo que la interfaz atrapa.
 *
 * Una pantalla que se rompe, una consulta que falla por un error de
 * programación o una promesa que nadie esperó terminan aquí. Hoy solo van a la
 * consola; cuando haya un servicio de monitoreo (Sentry, el registro del
 * backend), se conecta con `alReportarFallo` y ninguna pantalla cambia.
 *
 * Sin esto, un `TypeError` al transformar la respuesta de la API se veía como
 * «problemas de conexión» y no dejaba rastro en ningún lado.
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

/** Una petición que el propio componente canceló al desmontarse. */
export function esAborto(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/*
 * Lo que dice cada navegador cuando no encuentra un paquete de la aplicación.
 * Pasa tras cada despliegue: la pestaña abierta conserva el índice viejo, que
 * apunta a archivos con un hash que ya no existe en el servidor.
 */
const FALLOS_DE_CARGA = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
];

export function esFalloDeCarga(error: unknown): boolean {
  const mensaje = error instanceof Error ? error.message : String(error ?? "");
  return FALLOS_DE_CARGA.some((patron) => patron.test(mensaje));
}

const CLAVE_RECARGA = "kooaly:recarga-por-version";
const ESPERA_ENTRE_RECARGAS_MS = 60_000;

/**
 * Recarga la página para traer la versión nueva, una vez por minuto como
 * mucho. Devuelve `false` si no recargó.
 *
 * El tope es lo que evita un bucle: si el paquete sigue sin aparecer tras
 * recargar —el servidor está caído, no es un despliegue—, la segunda vez se
 * deja que la pantalla muestre el aviso en lugar de recargar para siempre.
 */
export function recargarPorVersionNueva(
  recargar: () => void = () => window.location.reload(),
): boolean {
  try {
    const ultima = Number(sessionStorage.getItem(CLAVE_RECARGA)) || 0;
    if (Date.now() - ultima < ESPERA_ENTRE_RECARGAS_MS) return false;
    sessionStorage.setItem(CLAVE_RECARGA, String(Date.now()));
  } catch {
    /* Sin almacenamiento no hay forma de saber si ya se recargó: recargar a
       ciegas podría no terminar nunca. */
    return false;
  }
  recargar();
  return true;
}

/**
 * Escucha lo que se escapa de React: promesas sin `catch`, errores fuera del
 * render y los paquetes que Vite no pudo precargar. Devuelve la limpieza.
 */
export function vigilarFallosGlobales(): () => void {
  const alFallarPrecarga = (evento: Event) => {
    /* Con `preventDefault` Vite no lanza el error; solo se evita si de verdad
       se va a recargar, para que la segunda vez llegue al límite de errores. */
    if (recargarPorVersionNueva()) evento.preventDefault();
  };
  const alRechazar = (evento: PromiseRejectionEvent) => {
    if (!esAborto(evento.reason)) reportarFallo(evento.reason, "promesa sin manejar");
  };
  const alFallar = (evento: ErrorEvent) => {
    reportarFallo(evento.error ?? evento.message, "error sin manejar");
  };

  window.addEventListener("vite:preloadError", alFallarPrecarga);
  window.addEventListener("unhandledrejection", alRechazar);
  window.addEventListener("error", alFallar);
  return () => {
    window.removeEventListener("vite:preloadError", alFallarPrecarga);
    window.removeEventListener("unhandledrejection", alRechazar);
    window.removeEventListener("error", alFallar);
  };
}
