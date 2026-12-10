import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellOff,
  Search,
  Trash2,
  EllipsisVertical,
  X,
} from "lucide-react";
import AvatarPersona from "./AvatarPersona";
import {
  persona,
  type Conversacion,
  type Persona,
} from "../../data/mensajeria";

/** Cuántos retratos entran en la pila antes de resumir el resto en «+N». */
const EN_LA_PILA = 4;

/**
 * Cabecera del hilo. Va dentro de la tarjeta de la derecha y por fuera de la
 * zona que se desplaza, así que se queda fija mientras se recorren los
 * mensajes: siempre se ve con quién se está hablando.
 *
 * Solo dos acciones: buscar dentro del chat —que reemplaza el título por el
 * campo mientras dura— y el menú con las opciones de la conversación.
 */
export default function CabeceraChat({
  conversacion,
  gente,
  busqueda,
  onBuscar,
  onVolver,
  onSilenciar,
  onEliminar,
}: {
  conversacion: Conversacion;
  /** Participantes del hilo; arman la pila de avatares. */
  gente: Persona[];
  /** Texto con el que se filtran los mensajes del hilo. */
  busqueda: string;
  onBuscar: (valor: string) => void;
  /** Vuelve a la lista. En pantallas anchas la lista ya está a la vista. */
  onVolver: () => void;
  onSilenciar: () => void;
  onEliminar: () => void;
}) {
  const [buscando, setBuscando] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const campoRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const enPila = conversacion.participantes.slice(0, EN_LA_PILA);
  const resto = conversacion.participantes.length - enPila.length;

  // Al abrir la búsqueda el foco va al campo, para escribir sin otro clic.
  useEffect(() => {
    if (buscando) campoRef.current?.focus();
  }, [buscando]);

  useEffect(() => {
    if (!menuAbierto) return;

    const fuera = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuAbierto(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAbierto(false);
    };

    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [menuAbierto]);

  const cerrarBusqueda = () => {
    setBuscando(false);
    onBuscar("");
  };

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-outline-variant bg-surface px-4 sm:px-5">
      {/* El disco de la izquierda es el de volver donde la lista no cabe, y
          el retrato del chat donde sí. */}
      <button
        type="button"
        onClick={onVolver}
        aria-label="Volver a la lista de chats"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
      >
        <ArrowLeft size={16} strokeWidth={1.75} />
      </button>

      {buscando ? (
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            ref={campoRef}
            value={busqueda}
            onChange={(e) => onBuscar(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") cerrarBusqueda();
            }}
            placeholder="Buscar en esta conversación…"
            aria-label="Buscar mensajes del chat"
            className="h-9 w-full rounded-full border border-outline-variant bg-surface-container pl-10 pr-4 text-[13px] font-normal text-on-surface outline-none transition-[color,background-color,border-color,box-shadow] placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20"
          />
        </div>
      ) : (
        <>
          <span className="hidden lg:block">
            <AvatarPersona
              nombre={conversacion.nombre}
              avatar={conversacion.avatar}
              clase={conversacion.clase}
              tam={32}
            />
          </span>

          <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold leading-6 text-on-surface">
            {conversacion.nombre}
          </h2>
        </>
      )}

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => (buscando ? cerrarBusqueda() : setBuscando(true))}
          title={buscando ? "Cerrar la búsqueda" : "Buscar mensajes"}
          aria-label={buscando ? "Cerrar la búsqueda" : "Buscar mensajes"}
          aria-pressed={buscando}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          {buscando ? (
            <X size={18} strokeWidth={1.75} />
          ) : (
            <Search size={18} strokeWidth={1.75} />
          )}
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuAbierto((v) => !v)}
            title="Opciones del chat"
            aria-label="Opciones del chat"
            aria-expanded={menuAbierto}
            aria-haspopup="menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            <EllipsisVertical size={18} strokeWidth={1.75} />
          </button>

          {menuAbierto && (
            <div
              role="menu"
              onClick={() => setMenuAbierto(false)}
              className="absolute right-0 top-11 z-30 flex min-w-[220px] flex-col p-1 rounded-xl border border-outline-variant bg-surface shadow-lg"
            >
              <OpcionMenu icono={BellOff} onClick={onSilenciar}>
                Silenciar conversación
              </OpcionMenu>
              <OpcionMenu icono={Trash2} peligro onClick={onEliminar}>
                Eliminar conversación
              </OpcionMenu>
            </div>
          )}
        </div>
      </div>

      {/* Participantes: se superponen para ocupar poco, y el sobrante se
          resume en un disco con la cuenta. */}
      <div className="hidden shrink-0 items-center gap-2 xl:flex">
        <div className="flex items-center">
          {enPila.map((id) => {
            const p = persona(gente, id);
            if (!p) return null;
            return (
              <span
                key={id}
                className="-ml-2 rounded-full ring-2 ring-surface first:ml-0"
              >
                <AvatarPersona
                  nombre={p.nombre}
                  avatar={p.avatar}
                  clase={p.clase}
                  tam={30}
                />
              </span>
            );
          })}

          {resto > 0 && (
            <span className="-ml-2 flex h-[30px] w-[30px] items-center justify-center rounded-full border border-outline-variant bg-surface-container text-[11px] font-semibold text-on-surface-variant ring-2 ring-surface">
              +{resto}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label="Ver todos los participantes"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowRight size={16} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}

function OpcionMenu({
  icono: Icono,
  peligro,
  onClick,
  children,
}: {
  icono: typeof BellOff;
  /** Lo que no tiene vuelta atrás se tiñe de rojo. */
  peligro?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        peligro
          ? "text-error hover:bg-error-container"
          : "text-on-surface hover:bg-surface-container"
      }`}
    >
      <Icono size={15} strokeWidth={1.75} className="shrink-0" />
      {children}
    </button>
  );
}
