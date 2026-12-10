import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { MessageSquarePlus, Search } from "lucide-react";
import { EtiquetaDocente } from "@kooaly/api";
import AvatarPersona from "./AvatarPersona";
import Resaltado from "./Resaltado";
import type { Persona } from "../../data/mensajeria";

/**
 * El buscador de la lista de chats, con las cuentas en un desplegable.
 *
 * Lo que se escribe filtra los chats de abajo y, a la vez, abre bajo la caja
 * las cuentas que coinciden por nombre o correo. Elegir una abre el chat con
 * esa persona —o el que ya había—, así que escribirle a alguien nuevo no
 * obliga a saber si la conversación existe.
 *
 * Las cuentas son solo las que el backend deja escribir a este rol: la
 * pantalla nunca recibe el directorio entero del colegio.
 */
export default function BuscadorPersonas({
  busqueda,
  personas,
  onBuscar,
  onElegir,
}: {
  busqueda: string;
  /** Cuentas que coinciden con la búsqueda, ya filtradas por la página. */
  personas: Persona[];
  onBuscar: (valor: string) => void;
  onElegir: (persona: Persona) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [indice, setIndice] = useState(0);
  const cajaRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const idLista = useId();

  /* Con varios hijos, un apoderado recibe al mismo docente una vez por hijo;
     en el desplegable basta con una fila por cuenta. */
  const opciones = useMemo(() => {
    const vistas = new Set<string>();
    return personas.filter((p) => !vistas.has(p.id) && !!vistas.add(p.id));
  }, [personas]);

  const buscando = busqueda.trim().length > 0;
  const visible = abierto && buscando;
  const activa = Math.min(indice, Math.max(opciones.length - 1, 0));

  useEffect(() => {
    if (!visible) return;
    const fuera = (e: MouseEvent) => {
      if (!cajaRef.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [visible]);

  /* La opción marcada con el teclado se mantiene a la vista al recorrer una
     lista más larga que el desplegable. */
  useEffect(() => {
    if (!visible) return;
    listaRef.current
      ?.querySelector<HTMLElement>(`[data-indice="${activa}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activa, visible]);

  function elegir(p: Persona) {
    setAbierto(false);
    onElegir(p);
  }

  function teclear(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      /* La caja de búsqueda se vacía sola con Escape; con el desplegable
         abierto, la primera pulsación solo lo cierra. */
      if (visible) {
        e.preventDefault();
        setAbierto(false);
      } else onBuscar("");
      return;
    }
    if (!buscando || opciones.length === 0) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAbierto(true);
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setIndice((activa + paso + opciones.length) % opciones.length);
    } else if (e.key === "Enter" && visible) {
      e.preventDefault();
      elegir(opciones[activa]);
    }
  }

  return (
    <div ref={cajaRef} className="relative">
      <Search
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
      />
      <input
        type="search"
        role="combobox"
        value={busqueda}
        onChange={(e) => {
          onBuscar(e.target.value);
          setIndice(0);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclear}
        placeholder="Buscar"
        aria-label="Buscar chats o cuentas por nombre o correo"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-activedescendant={
          visible && opciones.length > 0 ? `${idLista}-${activa}` : undefined
        }
        className="h-10 w-full rounded-[8px] border border-outline-variant bg-surface pl-9 pr-3 text-sm font-normal text-on-surface outline-none transition-[color,background-color,border-color,box-shadow] placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20"
      />

      {visible && (
        <div className="absolute inset-x-0 top-11 z-30 overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-lg">
          {opciones.length === 0 ? (
            <p className="px-4 py-3 text-[13px] font-medium text-on-surface-variant">
              Ninguna cuenta coincide con ese nombre o correo.
            </p>
          ) : (
            <ul
              ref={listaRef}
              id={idLista}
              role="listbox"
              aria-label="Cuentas a las que podés escribir"
              className="scroll-con-flechas flex max-h-72 flex-col overflow-y-auto overscroll-contain p-1"
            >
              {opciones.map((p, i) => {
                const marcada = i === activa;
                const detalle = p.relacion ?? p.usuario;
                return (
                  <li
                    key={p.id}
                    id={`${idLista}-${i}`}
                    data-indice={i}
                    role="option"
                    aria-selected={marcada}
                    /* `mousedown` y no `click`: así la caja no pierde el foco
                       antes de que la elección llegue. */
                    onMouseDown={(e) => {
                      e.preventDefault();
                      elegir(p);
                    }}
                    onMouseEnter={() => setIndice(i)}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${
                      marcada ? "bg-surface-container" : ""
                    }`}
                  >
                    <AvatarPersona
                      nombre={p.nombre}
                      avatar={p.avatar}
                      clase={p.clase}
                      tam={32}
                    />

                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold leading-5 text-on-surface">
                          <Resaltado texto={p.nombre} termino={busqueda} />
                        </span>
                        {p.etiqueta && <EtiquetaDocente texto={p.etiqueta} />}
                      </span>
                      <span className="truncate text-xs font-normal leading-4 text-on-surface-variant">
                        {p.correo ? (
                          <>
                            <Resaltado texto={p.correo} termino={busqueda} />
                            {detalle && ` · ${detalle}`}
                          </>
                        ) : (
                          detalle
                        )}
                      </span>
                    </span>

                    <MessageSquarePlus
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-on-surface-variant"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
