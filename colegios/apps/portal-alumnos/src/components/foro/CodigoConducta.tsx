import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  FileX2,
  Handshake,
  Heart,
  Lock,
  MessageCircle,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";

/** Las reglas del foro, cada una con su glifo y una línea que la explica. */
const REGLAS: { Icono: LucideIcon; titulo: string; detalle: string }[] = [
  {
    Icono: Heart,
    titulo: "Respeto ante todo",
    detalle:
      "Criticá ideas, no personas. No se tolera discriminación, insultos ni agresiones de ningún tipo.",
  },
  {
    Icono: MessageCircle,
    titulo: "Contenido relevante",
    detalle:
      "Publicá sobre tus cursos, tareas, proyectos o recursos que le sirvan al aula. Nada de spam ni publicidad.",
  },
  {
    Icono: Lock,
    titulo: "Privacidad",
    detalle:
      "No compartas datos personales, tuyos ni de otros. Cuidá la información sensible.",
  },
  {
    Icono: FileX2,
    titulo: "Integridad académica",
    detalle:
      "No pidas ni ofrezcas la resolución de tareas o evaluaciones calificadas.",
  },
  {
    Icono: Handshake,
    titulo: "Toda duda es bienvenida",
    detalle:
      "Acá no existe la pregunta tonta. Si alguien pregunta, ayudá o seguí de largo.",
  },
];

const CONSECUENCIAS = [
  "Eliminación del contenido publicado",
  "Suspensión temporal de la participación en el foro",
  "En casos graves, restricción permanente del acceso al foro",
];

/**
 * El código de conducta del foro, en una ventana que baja desde arriba al
 * abrirse. Se cierra con la X, con Escape, tocando el velo o con «Entendido».
 * Va por un portal al `body`: así ningún contenedor con desplazamiento o
 * recorte de la página la corta.
 */
export default function CodigoConducta({ onCerrar }: { onCerrar: () => void }) {
  const aceptar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    aceptar.current?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onCerrar]);

  return createPortal(
    <div
      className="conducta-velo fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:py-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-conducta"
        className="conducta-ventana sombra-modal relative w-full max-w-[640px] rounded-[10px] bg-surface px-6 pb-6 pt-8 sm:px-8"
      >
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={18} strokeWidth={2} />
        </button>

        {/* Encabezado */}
        <div className="flex flex-col items-center text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-container text-primary">
            <ShieldCheck size={20} strokeWidth={2} />
          </span>
          <h2
            id="titulo-conducta"
            className="mt-4 text-[22px] font-bold leading-7 text-on-surface"
          >
            Código de conducta
          </h2>
          <p className="mt-2 max-w-[470px] text-sm leading-[22px] text-on-surface-variant">
            La comunidad funciona cuando todos la cuidamos. Estas son las reglas
            que hacen posible un espacio seguro y útil para todos:
          </p>
        </div>

        {/* Reglas */}
        <ul className="mt-6 flex flex-col gap-4">
          {REGLAS.map(({ Icono, titulo, detalle }) => (
            <li key={titulo} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <Icono size={15} strokeWidth={2} />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold leading-5 text-on-surface">
                  {titulo}
                </span>
                <span className="text-[13px] leading-5 text-on-surface-variant">
                  {detalle}
                </span>
              </span>
            </li>
          ))}
        </ul>

        {/* Consecuencias */}
        <div className="mt-6 rounded-lg bg-surface-container-low px-4 py-3.5">
          <p className="text-[13px] font-semibold leading-5 text-on-surface">
            Incumplir estas normas puede resultar en:
          </p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {CONSECUENCIAS.map((c) => (
              <li
                key={c}
                className="flex items-center gap-2 text-[13px] leading-5 text-on-surface-variant"
              >
                <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-outline" />
                {c}
              </li>
            ))}
          </ul>
        </div>

        <button
          ref={aceptar}
          type="button"
          onClick={onCerrar}
          className="mt-6 flex h-11 w-full items-center justify-center rounded-[9px] bg-action text-[15px] font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Entendido, acepto las normas
        </button>
      </div>
    </div>,
    document.body,
  );
}
