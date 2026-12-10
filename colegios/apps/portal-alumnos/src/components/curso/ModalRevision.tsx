import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, CircleX } from "lucide-react";
import type { RevisionIncorrecta } from "../../data/curso-detalle";

/** Cuánto dura la entrada y la salida; debe coincidir con la clase de duración. */
const DURACION = 200;

/**
 * Revisión de conceptos: qué se falló, qué se había marcado y por qué no era.
 *
 * Se desmonta recién cuando termina la animación de salida, así el cierre se
 * ve y no desaparece de golpe. Cierra con la equis, con el botón, con Escape y
 * al pulsar fuera del panel.
 */
export default function ModalRevision({
  abierto,
  items,
  onCerrar,
}: {
  abierto: boolean;
  items: RevisionIncorrecta[];
  onCerrar: () => void;
}) {
  const [montado, setMontado] = useState(abierto);
  const [visible, setVisible] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  /* Entrada y salida. Al abrir se monta primero y se pinta el estado visible
     en el fotograma siguiente, que es lo que dispara la transición. */
  /* El cambio de `abierto` se atiende en el render y no en un efecto.
     Montar o empezar a ocultar es estado derivado de una prop, y hacerlo en un
     efecto obliga a un render de más: React pinta el modal sin montar, corre
     el efecto y vuelve a pintar. Ajustarlo aquí es el patrón que la propia
     documentación recomienda para «estado que depende de una prop». */
  const [anterior, setAnterior] = useState(abierto);
  if (anterior !== abierto) {
    setAnterior(abierto);
    if (abierto) setMontado(true);
    else setVisible(false);
  }

  /* Al efecto solo le queda lo que sí es sincronización con el navegador: el
     fotograma en que empieza la transición y el temporizador que desmonta al
     acabarla. */
  useEffect(() => {
    if (abierto) {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const id = window.setTimeout(() => setMontado(false), DURACION);
    return () => window.clearTimeout(id);
  }, [abierto]);

  /* Escape para cerrar y bloqueo del scroll de fondo mientras está abierto. */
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

  if (!montado) return null;

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={`fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-revision"
        tabIndex={-1}
        className={`relative flex h-[779px] max-h-[90vh] w-full max-w-[672px] flex-col overflow-hidden rounded-md border border-outline-variant bg-surface sombra-modal outline-none transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
          visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
        }`}
      >
        {/* Cierre, anclado a la esquina */}
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="absolute right-[17px] top-[17px] z-10 flex h-6 w-6 items-center justify-center rounded-sm text-on-surface opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={16} strokeWidth={1.33} />
        </button>

        {/* Cabecera */}
        <div className="shrink-0 px-[25px] pt-[25px]">
          <h2
            id="titulo-revision"
            className="text-lg font-semibold leading-7 text-on-surface"
          >
            Revisión de conceptos
          </h2>
        </div>

        {/* Cuerpo */}
        <div className="scroll-con-flechas flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-[25px] pt-4">
          <p className="flex items-center gap-2 text-sm font-medium leading-[21px] text-on-surface">
            <CircleX
              size={20}
              strokeWidth={1.67}
              className="shrink-0 text-error"
            />
            {items.length}{" "}
            {items.length === 1
              ? "respuesta incorrecta"
              : "respuestas incorrectas"}
          </p>

          <div className="flex flex-col gap-6 pb-2">
            {items.map((item, i) => (
              <div key={i} className="flex flex-col gap-3">
                <p className="text-base font-medium leading-6 text-on-surface">
                  {item.enunciado}
                </p>

                {/* La opción que se marcó. Va casi sin redondeo —2px— para que
                    se lea como un bloque señalado y no como una tarjeta más. */}
                <p className="flex items-start gap-2 rounded-[2px] border border-error bg-error-container p-4 text-sm leading-5 text-on-surface">
                  <span className="shrink-0 font-semibold">
                    {etiqueta(item.elegida)}
                  </span>
                  <span className="font-medium">{cuerpo(item.elegida)}</span>
                </p>

                <p className="text-sm font-normal leading-5 text-on-surface-variant">
                  {item.explicacion}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Pie: el filete no llega a los bordes y queda aire por debajo */}
        <div className="shrink-0 px-[25px] pb-[25px]">
          <div className="flex justify-end border-t border-outline-variant py-4">
            <button
              type="button"
              onClick={onCerrar}
              className="h-9 min-w-24 rounded-[7px] bg-action px-6 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** «A. Verdadero» → «A.», la letra que encabeza la opción. */
function etiqueta(elegida: string) {
  const punto = elegida.indexOf(".");
  return punto === -1 ? "" : elegida.slice(0, punto + 1);
}

/** «A. Verdadero» → «Verdadero», el texto de la opción. */
function cuerpo(elegida: string) {
  const punto = elegida.indexOf(".");
  return punto === -1 ? elegida : elegida.slice(punto + 1).trim();
}
