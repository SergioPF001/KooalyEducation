import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Info, CircleCheck } from "lucide-react";
import type { CriterioEvaluacion } from "../../data/curso-detalle";

/**
 * Con qué se corrige la entrega: el mínimo para aprobar y cada criterio con lo
 * que pesa. Comparte el esqueleto de `ModalRevision` —portal, Escape y clic
 * fuera—; lo que cambia es el cuerpo.
 */
export default function ModalCriterios({
  abierto,
  tipo,
  criterios,
  minimoAprobacion,
  onCerrar,
}: {
  abierto: boolean;
  /** Qué clase de tarea es: calificada, no calificada, evaluación. */
  tipo: string;
  criterios: CriterioEvaluacion[];
  minimoAprobacion: number;
  onCerrar: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const onTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", onTecla);

    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onTecla);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4"
    >
      {/* Sin borde: el fondo oscuro ya lo recorta. El radio es corto —12px—
          para que las esquinas se noten sin llegar a leerse como tarjeta. */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-criterios"
        tabIndex={-1}
        className="relative flex max-h-[88vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface sombra-modal outline-none"
      >
        {/* Cabecera: título y tipo de tarea a un lado, cierre al otro */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-outline-variant px-6 py-5">
          <div className="min-w-0">
            <h2
              id="titulo-criterios"
              className="flex items-center gap-1.5 text-lg font-semibold leading-7 text-on-surface"
            >
              Criterios de evaluación
              <Ayuda>
                Cada criterio indica qué se tendrá en cuenta al corregir tu
                entrega y cuánto aporta a la nota final.
              </Ayuda>
            </h2>
            <p className="mt-0.5 truncate text-xs font-medium leading-4 text-on-surface-variant">
              {tipo}
            </p>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-on-surface opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={16} strokeWidth={1.33} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="scroll-con-flechas flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 py-6">
          <MinimoParaAprobar valor={minimoAprobacion} />

          <div className="flex flex-col gap-3">
            <h3 className="text-base font-bold leading-6 text-on-surface">
              Criterios de evaluación
            </h3>

            {criterios.map((c) => (
              <div
                key={c.titulo}
                className={`flex items-start justify-between gap-5 rounded-2xl border p-4 sm:p-5 ${
                  c.cumplido
                    ? "border-primary/40 bg-primary-container/40"
                    : "border-outline-variant bg-surface-container-low"
                }`}
              >
                <div className="min-w-0">
                  <p className="flex items-start gap-2 text-sm font-bold leading-5 text-on-surface sm:text-base sm:leading-6">
                    {c.cumplido && <CircleCheck size={18} className="mt-0.5 shrink-0 text-primary" />}
                    {c.titulo}
                  </p>
                  {c.descripcion !== c.titulo && (
                    <p className="mt-1 text-[13px] font-normal leading-5 text-on-surface-variant">{c.descripcion}</p>
                  )}
                  {c.cumplido && <span className="mt-2 inline-flex rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-semibold text-primary">Criterio cumplido</span>}
                </div>
                <span className="shrink-0 text-sm font-bold text-on-surface-variant">{c.peso} %</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pie */}
        <div className="flex shrink-0 justify-end border-t border-outline-variant px-6 py-4">
          <button
            type="button"
            onClick={onCerrar}
            className="h-9 min-w-24 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Globo de ayuda del encabezado. Se centra respecto del icono —no del texto—
 * y solo aparece al apuntarlo o al enfocarlo con el teclado.
 */
function Ayuda({ children }: { children: React.ReactNode }) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label="Qué es un criterio de evaluación"
        className="flex items-center justify-center rounded-full text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:text-on-surface"
      >
        <Info size={16} strokeWidth={1.75} className="shrink-0" />
      </button>

      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 w-[248px] -translate-x-1/2 rounded-md bg-inverse-surface px-3 py-2 text-center text-[11px] font-medium leading-4 text-inverse-on-surface opacity-0 shadow-lg transition-opacity duration-150 ease-out group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none"
      >
        {children}
      </span>
    </span>
  );
}

/**
 * Dónde queda la línea de aprobación sobre la escala vigesimal de 0 a 20. El valor se
 * repite en la escala y en el globo para que se lea sin tener que medir a ojo
 * dónde termina la parte pintada de la barra.
 */
function MinimoParaAprobar({ valor }: { valor: number }) {
  return (
    <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
      <p className="text-sm font-semibold leading-5 text-on-surface">
        Nota mínima para aprobar
      </p>

      {/* Globo anclado al valor; el alto reservado evita que empuje la barra. */}
      <div className="relative mt-3 h-6">
        <span
          style={{ left: `${Math.min(100, Math.max(0, valor * 5))}%` }}
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-inverse-surface px-2 py-1 text-[11px] font-semibold leading-3 text-inverse-on-surface"
        >
          Aprobado
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-highest">
        <div
          className="h-full rounded-full bg-action"
          style={{ width: `${Math.min(100, Math.max(0, valor * 5))}%` }}
        />
      </div>

      <div className="relative mt-2 h-4 text-xs font-medium leading-4 text-on-surface-variant">
        <span className="absolute left-0 top-0">0</span>
        <span
          style={{ left: `${Math.min(100, Math.max(0, valor * 5))}%` }}
          className="absolute top-0 -translate-x-1/2 font-semibold text-action"
        >
          {valor}
        </span>
        <span className="absolute right-0 top-0">20</span>
      </div>
    </div>
  );
}
