import { Link } from "react-router-dom";
import { ArrowLeft, BellOff, MessageCircle, MessageSquarePlus } from "lucide-react";
import { EtiquetaDocente, PildoraAdjunto } from "@kooaly/api";
import { ListaChatsEsqueleto } from "../esqueletos/Mensajeria";
import PillOpciones from "../ui/PillOpciones";
import AvatarPersona from "./AvatarPersona";
import BuscadorPersonas from "./BuscadorPersonas";
import Resaltado from "./Resaltado";
import {
  adelanto,
  type Conversacion,
  type Persona,
} from "../../data/mensajeria";

/**
 * Interior de la columna izquierda: arriba una franja fija con el regreso,
 * el título, el buscador y los filtros, cerrada por un filete; debajo la
 * lista, que es lo único que se desplaza. Los chats son filas planas: la
 * columna ya es la caja, así que no hace falta que cada fila sea otra.
 *
 * Una sola caja de texto busca las dos cosas: conversaciones abiertas y
 * personas del colegio. Las cuentas que coinciden salen en un desplegable bajo
 * la caja, porque abren —o recuperan— un chat en vez de filtrar la lista.
 */
/** Las dos vistas de la lista: todo lo abierto o solo los grupos. */
const FILTROS = [
  { id: "todos", label: "Todos" },
  { id: "grupos", label: "Grupos" },
] as const;

export type FiltroChats = (typeof FILTROS)[number]["id"];

/** Fila de la lista: plana, con el gris del hover como única respuesta. */
const FILA = "hover:bg-surface-container";
/** La fila del chat abierto. */
const FILA_ELEGIDA = "bg-primary-container";

export default function ListaChats({
  conversaciones,
  activaId,
  busqueda,
  filtro,
  personas,
  cargando,
  encabezado,
  onBuscar,
  onFiltrar,
  onElegir,
  onAbrirCon,
}: {
  /**
   * Título de la página y enlace de regreso, arriba del buscador. Lo pasa la
   * página que hace de la columna su propia cabecera (alumnos y padres); sin él, la
   * franja es solo buscador y filtros, para quien ya tiene un título arriba.
   */
  encabezado?: { titulo: string; volver?: { texto: string; to: string } };
  conversaciones: Conversacion[];
  activaId: string;
  busqueda: string;
  filtro: FiltroChats;
  /**
   * Personas del directorio a las que se puede escribir.
   *
   * Al buscar, las que coinciden van al desplegable del buscador. Sin
   * búsqueda, un portal con un directorio corto —el de padres: los docentes
   * de sus hijos— las pasa igual, y se listan abajo para que se pueda
   * escribir sin saber a quién buscar; cada una en el bloque que diga su
   * `grupo`, en el orden en que llegan.
   */
  personas: Persona[];
  /**
   * Primera carga de las conversaciones.
   *
   * El esqueleto va aquí dentro y no en la página para que el buscador y las
   * píldoras de filtro queden en su sitio: son la franja fija de la tarjeta, y
   * si desaparecieran mientras carga, la lista entraría empujándolas hacia
   * abajo.
   */
  cargando: boolean;
  onBuscar: (valor: string) => void;
  onFiltrar: (filtro: FiltroChats) => void;
  onElegir: (id: string) => void;
  onAbrirCon: (persona: Persona) => void;
}) {
  /* Al buscar, las cuentas salen en el desplegable del buscador; los bloques
     de abajo quedan para el directorio que un portal ofrece sin buscar. */
  const buscando = busqueda.trim().length > 0;
  const grupos = buscando ? [] : agrupar(personas);

  return (
    <>
      <div
        className={`shrink-0 border-b border-outline-variant ${
          encabezado ? "px-4 pb-4 pt-6" : "bg-surface px-3 py-2.5"
        }`}
      >
        {encabezado?.volver && (
          <Link
            to={encabezado.volver.to}
            className="mb-5 flex w-fit items-center gap-1.5 rounded-sm text-[13px] font-normal leading-5 text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft size={14} strokeWidth={1.75} className="shrink-0" />
            {encabezado.volver.texto}
          </Link>
        )}

        {encabezado && (
          <h1 className="mb-4 text-2xl font-bold leading-8 tracking-[-0.5px] text-on-surface">
            {encabezado.titulo}
          </h1>
        )}

        <div className="flex flex-col gap-2.5">
          <BuscadorPersonas
            busqueda={busqueda}
            personas={buscando ? personas : []}
            onBuscar={onBuscar}
            onElegir={onAbrirCon}
          />

          <PillOpciones
            opciones={FILTROS}
            valor={filtro}
            onCambio={onFiltrar}
            etiqueta="Filtrar chats"
          />
        </div>
      </div>

      <div className="scroll-con-flechas flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-2">
        {cargando && <ListaChatsEsqueleto />}

        {!cargando && conversaciones.length === 0 && grupos.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <MessageCircle
              size={30}
              strokeWidth={1.75}
              aria-hidden
              className="text-on-surface-variant/50"
            />
            <p className="text-sm font-normal leading-5 text-on-surface-variant">
              {buscando
                ? "Ningún chat coincide. Elegí una cuenta del buscador para escribirle."
                : "Todavía no tenés conversaciones. Buscá a alguien por nombre o correo."}
            </p>
          </div>
        )}

        <ul className="flex flex-col gap-0.5">
          {conversaciones.map((c) => {
            const activa = c.id === activaId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onElegir(c.id)}
                  aria-current={activa ? "true" : undefined}
                  /* Fila plana: el gris aparece al pasar el mouse y el
                     elegido toma el relleno de marca, la misma señal de «esto
                     es lo que estás mirando» del resto del portal. */
                  className={`flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                    activa ? FILA_ELEGIDA : FILA
                  }`}
                >
                  <AvatarPersona
                    nombre={c.nombre}
                    avatar={c.avatar}
                    clase={c.clase}
                    tam={40}
                  />

                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-semibold leading-5 text-on-surface">
                        <Resaltado texto={c.nombre} termino={busqueda} />
                      </span>
                      {c.silenciada && (
                        <BellOff
                          size={13}
                          strokeWidth={1.75}
                          aria-label="Silenciada"
                          className="shrink-0 text-on-surface-variant"
                        />
                      )}
                    </span>
                    <span className="truncate text-[13px] font-normal leading-5 text-on-surface-variant">
                      {c.ultimoAutor && `${c.ultimoAutor}: `}
                      {c.ultimoAdjunto && <PildoraAdjunto adjunto={c.ultimoAdjunto} />}
                      <Resaltado texto={adelanto(c)} termino={busqueda} />
                    </span>
                  </span>

                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[11px] font-normal leading-4 text-on-surface-variant">
                      {c.hora}
                    </span>
                    {!!c.noLeidos && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {grupos.map((g) => (
          <section key={g.rotulo}>
            <p className="px-2 pb-2 pt-5 text-[10px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant">
              {g.rotulo}
            </p>
            <ul className="flex flex-col gap-0.5">
              {g.personas.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onAbrirCon(p)}
                    className={`flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${FILA}`}
                  >
                    <AvatarPersona
                      nombre={p.nombre}
                      avatar={p.avatar}
                      clase={p.clase}
                      tam={40}
                      online={p.online}
                    />

                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-semibold leading-5 text-on-surface">
                          <Resaltado texto={p.nombre} termino={busqueda} />
                        </span>
                        {p.etiqueta && <EtiquetaDocente texto={p.etiqueta} />}
                      </span>
                      <span className="truncate text-[13px] font-normal leading-5 text-on-surface-variant">
                        {p.relacion ? (
                          <Resaltado texto={p.relacion} termino={busqueda} />
                        ) : (
                          <>
                            @<Resaltado texto={p.usuario} termino={busqueda} /> ·{" "}
                            {p.rol}
                          </>
                        )}
                      </span>
                    </span>

                    <MessageSquarePlus
                      size={17}
                      strokeWidth={1.75}
                      className="shrink-0 text-on-surface-variant"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** Reparte las personas en sus bloques, respetando el orden de llegada. */
function agrupar(personas: Persona[]) {
  const grupos = new Map<string, Persona[]>();
  for (const p of personas) {
    const rotulo = p.grupo ?? "Personas del colegio";
    grupos.set(rotulo, [...(grupos.get(rotulo) ?? []), p]);
  }
  return [...grupos].map(([rotulo, lista]) => ({ rotulo, personas: lista }));
}
