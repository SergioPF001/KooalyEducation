import { useEffect, useState } from "react";
import { Pin, PinOff, Trash2 } from "lucide-react";

/* ────────────────────────────────────────────────────────────
   Controles del tutor del aula: fijar un tema y borrar lo que
   se publicó. Solo se dibujan cuando el servidor dice que quien
   mira puede moderar; igual el servidor lo vuelve a comprobar.
   ──────────────────────────────────────────────────────────── */

/** Marco común: la misma cápsula de 28px que las píldoras del foro. */
const CAPSULA =
  "flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50";

/** Fija o suelta un tema. Fijado va primero en el listado, con su fondo. */
export function BotonFijar({
  fijado,
  onClick,
  ocupado = false,
}: {
  fijado: boolean;
  onClick: () => void;
  ocupado?: boolean;
}) {
  const Icono = fijado ? PinOff : Pin;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={ocupado}
      aria-pressed={fijado}
      className={`${CAPSULA} ${
        fijado
          ? "border-transparent bg-primary-container text-on-primary-container hover:opacity-90"
          : "border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      }`}
    >
      <Icono size={15} strokeWidth={1.75} className="shrink-0" />
      {fijado ? "Soltar" : "Fijar"}
    </button>
  );
}

/**
 * Borrar pide un segundo clic: el primero lo arma y el botón pasa a decir
 * «¿Eliminar?» en rojo; si no se confirma en unos segundos, se desarma solo.
 * Evita el borrado por un clic de más sin abrir una ventana por cada cosa.
 */
export function BotonEliminar({
  etiqueta,
  onConfirmar,
  compacto = false,
}: {
  /** Qué se borra, para el lector de pantalla: «el tema», «la respuesta». */
  etiqueta: string;
  onConfirmar: () => void;
  /** Sin rótulo, solo el icono: para las respuestas. */
  compacto?: boolean;
}) {
  const [armado, setArmado] = useState(false);

  useEffect(() => {
    if (!armado) return;
    const t = window.setTimeout(() => setArmado(false), 3000);
    return () => window.clearTimeout(t);
  }, [armado]);

  return (
    <button
      type="button"
      onClick={() => {
        if (armado) {
          setArmado(false);
          onConfirmar();
        } else {
          setArmado(true);
        }
      }}
      aria-label={armado ? `Confirmar: eliminar ${etiqueta}` : `Eliminar ${etiqueta}`}
      className={`${CAPSULA} ${
        armado
          ? "border-transparent bg-error-container text-on-error-container"
          : compacto
            ? "border-transparent px-2 text-on-surface-variant hover:bg-surface-container hover:text-error"
            : "border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-error"
      }`}
    >
      <Trash2 size={15} strokeWidth={1.75} className="shrink-0" />
      {armado ? "¿Eliminar?" : compacto ? null : "Eliminar"}
    </button>
  );
}

/**
 * Rótulo de tema fijado: va en su propio renglón, arriba del autor, y dice
 * quién lo fijó —el tutor del aula—. En el azul de acento, el mismo tono del
 * fondo del tema pero con fuerza de texto.
 */
export function EtiquetaFijado() {
  return (
    <p className="flex items-center gap-1.5 text-[12px] font-bold leading-4 text-primary">
      <Pin size={13} strokeWidth={2.25} className="shrink-0 fill-current" />
      Fijado por el profesor
    </p>
  );
}

/**
 * Fondo de un tema fijado: azul pastel, para que destaque sin gritar, con las
 * esquinas de abajo casi rectas y una línea fina del mismo azul, más intensa,
 * que lo cierra por abajo. En oscuro se rebaja y queda apenas por encima del
 * lienzo.
 */
export const FONDO_FIJADO =
  "rounded-t-lg rounded-b-[3px] border-b border-primary/40 bg-primary-container dark:bg-primary-container/60";
