import { Girador } from "./Cargando";
import { mensajeAmable } from "./errores";
import type { ErrorApi } from "./errores";

/**
 * Franja de estado para una pantalla que lee de la API.
 *
 * Va sobre el contenido en vez de sustituirlo: mientras recarga, lo que ya se
 * leyó sigue en pantalla, y un fallo de red no borra lo que el usuario estaba
 * mirando. Sustituirlo por un esqueleto en cada recarga hace que la página
 * parpadee sin motivo.
 *
 * No devuelve nada cuando todo va bien, así que se puede dejar puesta.
 */
export function EstadoCarga({
  cargando,
  error,
  recargar,
  /** Qué se estaba leyendo; aparece en el aviso. */
  que = "la información",
}: {
  cargando: boolean;
  error: ErrorApi | null;
  recargar?: () => void;
  que?: string;
}) {
  if (error) {
    return (
      <div
        role="alert"
        className="mb-4 flex flex-wrap items-center gap-3 rounded-[7px] border border-outline-variant bg-error-container px-4 py-3 text-sm text-error"
      >
        <span className="min-w-0 flex-1">
          No se pudo cargar {que}. {mensajeAmable(error)}
        </span>
        {recargar && (
          <button
            type="button"
            onClick={recargar}
            className="flex h-8 shrink-0 items-center rounded-[7px] border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  if (cargando) {
    return (
      <div
        role="status"
        className="mb-4 flex items-center gap-2.5 text-sm text-on-surface-variant"
      >
        <Girador />
        Cargando {que}…
      </div>
    );
  }

  return null;
}
