/* ────────────────────────────────────────────────────────────
   BOTONES — la regla del sistema de diseño
   ────────────────────────────────────────────────────────────
   Las clases salen tal cual del portal de profesores, que es
   donde vive la versión canónica. La geometría es siempre la
   misma y lo único que cambia entre variantes es el relleno:

     · 36px de alto (h-9), radio de 7px
     · texto de 14px semibold, interlínea de 20px
     · sombra `xs`, transición solo de color
     · anillo de foco visible y estado deshabilitado al 40 %

   Van como constantes —y no como componente— porque el mismo
   estilo lo usan `<button>`, `<Link>` y `<label>`, y así cada
   sitio conserva el elemento que le corresponde.

   Para variar el ancho o el margen se concatena al final:
   `${BOTON_PRIMARIO} w-full`, que es lo que gana en Tailwind.
   ──────────────────────────────────────────────────────────── */

/** Tramo común: geometría, tipografía, foco y deshabilitado. */
const BASE =
  "flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] px-5 " +
  "text-sm font-semibold leading-5 shadow-xs outline-none transition-colors " +
  "focus-visible:ring-2 focus-visible:ring-primary " +
  "disabled:cursor-not-allowed disabled:opacity-40";

/** Acción principal de la pantalla. Solo una por vista. */
export const BOTON_PRIMARIO = `${BASE} bg-action text-on-action hover:bg-action-hover`;

/** Acción de apoyo: mismo peso visual, sin el relleno de color. */
export const BOTON_SECUNDARIO = `${BASE} border border-outline-variant bg-surface text-on-surface hover:bg-surface-container`;

/** Cancelar o descartar: sin borde ni relleno hasta que se apunta. */
export const BOTON_FANTASMA = `${BASE} text-on-surface-variant hover:bg-surface-container hover:text-on-surface`;

/** Lo que no tiene vuelta atrás: borrar, expulsar, anular. */
export const BOTON_PELIGRO = `${BASE} border border-outline-variant bg-surface text-error hover:bg-error-container`;

/** Solo icono, en disco. El aria-label es obligatorio en el sitio de uso. */
export const BOTON_ICONO =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant " +
  "bg-surface text-on-surface-variant shadow-xs outline-none transition-colors " +
  "hover:bg-surface-container hover:text-on-surface " +
  "focus-visible:ring-2 focus-visible:ring-primary " +
  "disabled:cursor-not-allowed disabled:opacity-40";

/** Solo icono y sin disco, para barras densas donde el borde estorba. */
export const BOTON_ICONO_FANTASMA =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] " +
  "text-on-surface-variant outline-none transition-colors " +
  "hover:bg-surface-container hover:text-on-surface " +
  "focus-visible:ring-2 focus-visible:ring-primary " +
  "disabled:cursor-not-allowed disabled:opacity-40";
