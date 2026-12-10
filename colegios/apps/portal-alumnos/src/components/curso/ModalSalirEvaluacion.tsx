import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";

/**
 * El aviso antes de dejar una evaluación empezada.
 *
 * Salir es enviar: lo respondido hasta acá es lo que se corrige, y este
 * intento ya no se puede retomar. Por eso la acción segura —seguir
 * respondiendo— es la principal y la que se elige con Escape o tocando
 * fuera; salir pide un clic deliberado.
 *
 * Comparte el esqueleto de `ModalCriterios`: portal, Escape y clic fuera.
 */
export default function ModalSalirEvaluacion({
  abierto,
  respondidas,
  total,
  intentosRestantes,
  enviando,
  fallo,
  onQuedarse,
  onSalir,
  onSalirSinEnviar,
}: {
  abierto: boolean;
  respondidas: number;
  total: number;
  /** Los que le quedan después de este; cero si era el último. */
  intentosRestantes: number;
  enviando: boolean;
  /** El envío no llegó: se ofrece salir igual. */
  fallo: boolean;
  onQuedarse: () => void;
  onSalir: () => void;
  /**
   * Salir aunque el envío no haya llegado. El intento queda abierto en el
   * servidor y se envía con lo autoguardado la próxima vez que se abra.
   */
  onSalirSinEnviar: () => void;
}) {
  const quedarseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const onTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando) onQuedarse();
    };
    document.addEventListener("keydown", onTecla);

    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    quedarseRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onTecla);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto, enviando, onQuedarse]);

  if (!abierto) return null;

  const sinResponder = total - respondidas;

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !enviando) onQuedarse();
      }}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-salir-evaluacion"
        aria-describedby="detalle-salir-evaluacion"
        className="relative flex w-full max-w-[460px] flex-col gap-5 rounded-2xl border border-outline-variant bg-surface p-6 sombra-modal"
      >
        <div className="flex flex-col gap-3">
          <h2
            id="titulo-salir-evaluacion"
            className="flex items-center gap-2 text-lg font-semibold leading-7 text-on-surface"
          >
            <TriangleAlert size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
            ¿Salir de la evaluación?
          </h2>
          <div
            id="detalle-salir-evaluacion"
            className="flex flex-col gap-2 text-sm font-normal leading-6 text-on-surface-variant"
          >
            <p>
              Si sales ahora, la evaluación se enviará con lo que respondiste
              hasta este momento:{" "}
              <span className="font-semibold text-on-surface">
                {respondidas} de {total} {total === 1 ? "pregunta" : "preguntas"}
              </span>
              .{" "}
              {sinResponder > 0 &&
                `${sinResponder === 1 ? "La que queda sin responder se envía" : `Las ${sinResponder} que quedan sin responder se envían`} en blanco. `}
              Contará como realizada y no podrás volver a este intento.
            </p>
            <p>
              {intentosRestantes > 0
                ? `Te ${intentosRestantes === 1 ? "queda 1 intento" : `quedan ${intentosRestantes} intentos`} para volver a rendirla desde cero.`
                : "No te quedan más intentos para esta evaluación."}
            </p>
          </div>
        </div>

        {fallo && (
          <p className="rounded-[10px] border border-error/30 bg-error-container p-3 text-[13px] font-medium leading-5 text-on-error-container">
            No se pudo enviar la evaluación. Revisa tu conexión e inténtalo de
            nuevo. Si sales igual, se enviará con lo que quedó guardado la
            próxima vez que la abras.
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {fallo ? (
            <button
              type="button"
              onClick={onSalirSinEnviar}
              disabled={enviando}
              className="flex h-10 items-center justify-center rounded-[7px] border border-outline-variant bg-surface px-4 text-sm font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
            >
              Salir igual
            </button>
          ) : null}
          <button
            type="button"
            onClick={onSalir}
            disabled={enviando}
            className="flex h-10 items-center justify-center rounded-[7px] border border-error/40 bg-surface px-4 text-sm font-semibold text-error outline-none transition-colors hover:bg-error-container focus-visible:ring-2 focus-visible:ring-error disabled:opacity-50"
          >
            {enviando ? "Enviando…" : fallo ? "Reintentar el envío" : "Salir y enviar"}
          </button>
          <button
            ref={quedarseRef}
            type="button"
            onClick={onQuedarse}
            disabled={enviando}
            className="flex h-10 items-center justify-center rounded-[7px] bg-action px-5 text-sm font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            Seguir respondiendo
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
