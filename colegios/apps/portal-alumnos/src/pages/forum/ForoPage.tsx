import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, Link2, MessageSquareText, Plus, Search, Tag } from "lucide-react";
import TopNavBar from "../../components/layout/TopNavBar";
import Avatar from "../../components/foro/Avatar";
import EtiquetaCategoria from "../../components/foro/EtiquetaCategoria";
import EditorForo from "../../components/foro/EditorForo";
import { textoPlano } from "../../components/foro/textoPlano";
import PanelComunidad from "../../components/foro/PanelComunidad";
import { PildoraRespuestas, PildoraVoto } from "../../components/foro/Pildoras";
import {
  BotonEliminar,
  BotonFijar,
  EtiquetaFijado,
  FONDO_FIJADO,
} from "../../components/foro/Moderacion";
import {
  type CategoriaForo,
  type EstiloCategoria,
  type PostForo,
} from "../../data/foro";
import { EstadoCarga, EstadoVacio, EtiquetaDocente, useSalaAula, mensajeAmable, recurso } from "@kooaly/api";
import { useAccionesForo, useCategoriasForo, useForo, useMiAulaForo } from "../../datos";
import { ForoEsqueleto } from "../../components/esqueletos/Foro";

/** Los tres criterios del selector «Ordenar por». */
const ORDENES: {
  id: string;
  rotulo: string;
  comparar: (a: PostForo, b: PostForo) => number;
}[] = [
  {
    id: "recientes",
    rotulo: "Más recientes",
    comparar: (a, b) => b.publicado - a.publicado,
  },
  {
    id: "votados",
    rotulo: "Más votados",
    comparar: (a, b) => b.votos - a.votos,
  },
  {
    id: "comentados",
    rotulo: "Más comentados",
    comparar: (a, b) => b.respuestas.length - a.respuestas.length,
  },
];

export default function ForoPage() {
  /* El foro es privado por aula: sin ninguna no hay nada que listar, y con
     más de una —solo le pasa a un docente tutor de varias secciones— hace
     falta elegir cuál. La elección vive en la URL para que sobreviva a
     entrar a un post y volver. */
  const {
    aulas,
    cargando: cargandoAulas,
    error: errorAulas,
    recargar: recargarAulas,
  } = useMiAulaForo();
  const [params, setParams] = useSearchParams();
  const aulaElegida = aulas.find((a) => a.aulaId === params.get("aula"));
  const aula = aulaElegida ?? aulas[0];

  /* Los posts viven en el módulo de datos: votar o publicar los muta, así que
     la página necesita un tirón para volver a pintarse. */
  const { posts, cargando, error, recargar } = useForo("reciente", aula?.aulaId);
  const { votar, publicar, fijar, eliminarPost } = useAccionesForo();
  /* Las categorías con que se filtra y se etiqueta son las que el colegio
     tiene dadas de alta, no un catálogo escrito en el portal. */
  const { materias, tipos, idsDe, estiloDe } = useCategoriasForo();

  // Se recarga sola cuando alguien publica, responde o vota en esta aula.
  useSalaAula(aula?.aulaId, () => recargar());

  const [busqueda, setBusqueda] = useState("");
  /** Nombres de categoría marcados; vacío es «todas». */
  const [filtros, setFiltros] = useState<string[]>([]);
  const [orden, setOrden] = useState(ORDENES[0]);
  const [componiendo, setComponiendo] = useState(false);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    // Los dos apartados se cruzan: dentro de cada uno alcanza con que
    // coincida una marcada, pero hay que cumplir con los dos.
    const deMateria = filtros.filter((f) =>
      materias.some((m) => m.nombre === f),
    );
    const deTipo = filtros.filter((f) => tipos.some((t) => t.nombre === f));

    return posts
      .filter(
        (p) =>
          !deMateria.length || p.categorias.some((c) => deMateria.includes(c)),
      )
      .filter(
        (p) => !deTipo.length || p.categorias.some((c) => deTipo.includes(c)),
      )
      .filter(
        (p) =>
          !texto ||
          p.titulo.toLowerCase().includes(texto) ||
          p.cuerpo.toLowerCase().includes(texto) ||
          p.autor.toLowerCase().includes(texto),
      )
      .sort(orden.comparar);
  }, [posts, busqueda, filtros, orden, materias, tipos]);

  const alternarFiltro = (nombre: string) =>
    setFiltros((f) =>
      f.includes(nombre) ? f.filter((x) => x !== nombre) : [...f, nombre],
    );

  // Sin matrícula activa no hay aula para la que armar un foro: se avisa
  // en vez de mostrar un listado vacío.
  if (!cargandoAulas && !errorAulas && aulas.length === 0) {
    return (
      <div className="flex h-screen overflow-hidden bg-background text-on-background">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
          <div className="h-16 w-full shrink-0">
            <TopNavBar />
          </div>
          <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="max-w-[360px] text-sm font-medium text-on-surface-variant">
              No tenés una matrícula activa este año.
            </p>
          </main>
        </div>
      </div>
    );
  }

  /* El nombre real del aula reemplaza el framing genérico de «todo el
     colegio» que trae el panel por defecto. */
  const comunidadAula = aula
    ? {
        titulo: `Foro de ${aula.nombre}`,
        descripcion:
          "Espacio privado para los alumnos y el tutor de esta aula.",
      }
    : undefined;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {/* La lista tiene su propio esqueleto en la primera carga. Si ya hay
              posts, se conservan durante una recarga en vez de taparlos con
              el spinner genérico «Cargando el foro». El contenedor solo existe
              con un error: vacío, sumaba aire entre la barra y el buscador. */}
          {(errorAulas ?? error) && (
            <div className="px-6 pt-4 sm:px-7">
              <EstadoCarga
                cargando={false}
                error={errorAulas ?? error}
                recargar={() => {
                  recargarAulas();
                  recargar();
                }}
                que="el foro"
              />
            </div>
          )}
          <div className="mx-auto flex w-full max-w-[1285px] gap-8 px-6 pb-10 pt-4">
            {/* ── Hilo ─────────────────────────────────────────────── */}
            <section className="flex min-w-0 flex-1 flex-col xl:max-w-[860px]">
              {/* Barra de herramientas: buscar, filtrar, publicar */}
              <div className="flex items-center gap-2 pb-1">
                <div className="relative min-w-0 flex-1">
                  <Search
                    size={16}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                  />
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar…"
                    aria-label="Buscar en el foro"
                    className="h-8 w-full rounded-full border border-outline-variant bg-surface-container pl-9 pr-4 text-sm font-normal text-on-surface outline-none transition-[color,background-color,border-color,box-shadow] placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20"
                  />
                </div>

                <Desplegable
                  etiqueta={
                    <>
                      <Tag
                        size={15}
                        strokeWidth={1.75}
                        className="shrink-0 text-on-surface-variant"
                      />
                      <span className="text-sm font-medium leading-5 text-on-surface-variant">
                        {/* Lo elegido a la vista: una categoría se nombra;
                            varias, la primera y cuántas más. */}
                        {filtros.length === 0
                          ? "Categorías"
                          : filtros.length === 1
                            ? filtros[0]
                            : `${filtros[0]} +${filtros.length - 1}`}
                      </span>
                    </>
                  }
                  className="rounded-[11px] border border-outline-variant bg-surface"
                  cerrarAlElegir={false}
                >
                  <div className="flex max-h-[420px] w-[232px] flex-col overflow-y-auto p-1">
                    {/* Quitar todo lo marcado es una opción más, arriba de todo */}
                    <button
                      type="button"
                      onClick={() => setFiltros([])}
                      className={`rounded-lg px-2.5 py-2 text-left text-sm leading-5 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
                        filtros.length
                          ? "font-normal text-on-surface-variant"
                          : "font-semibold text-on-surface"
                      }`}
                    >
                      Todas
                    </button>

                    <span className="mx-2.5 my-1.5 h-px bg-outline-variant" />

                    <ApartadoFiltro
                      rotulo="Categoría"
                      categorias={materias}
                      marcadas={filtros}
                      onAlternar={alternarFiltro}
                    />

                    <span className="mx-2.5 my-1.5 h-px bg-outline-variant" />

                    <ApartadoFiltro
                      rotulo="Tipo de hilo"
                      categorias={tipos}
                      marcadas={filtros}
                      onAlternar={alternarFiltro}
                    />
                  </div>
                </Desplegable>

                <button
                  type="button"
                  onClick={() => setComponiendo(true)}
                  className="flex h-[34px] shrink-0 items-center gap-2 rounded-[11px] bg-inverse-surface px-3.5 text-sm font-medium leading-5 text-inverse-on-surface outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Plus size={15} strokeWidth={2} className="shrink-0" />
                  Nuevo post
                </button>
              </div>

              {/* Orden — y aula, cuando hay más de una para elegir */}
              <div className="flex items-center gap-2 pb-3">
                {aulas.length > 1 && aula && (
                  <Desplegable
                    etiqueta={
                      <>
                        <span className="text-sm font-normal leading-5 text-on-surface-variant">
                          Aula:
                        </span>
                        <span className="text-sm font-bold leading-5 text-on-surface">
                          {aula.nombre}
                        </span>
                      </>
                    }
                    className="rounded-lg pl-3 pr-2"
                  >
                    <ul className="flex flex-col p-1">
                      {aulas.map((a) => (
                        <li key={a.aulaId}>
                          <button
                            type="button"
                            onClick={() => setParams({ aula: a.aulaId })}
                            className={`w-full rounded-lg px-2.5 py-2 text-left text-sm leading-5 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
                              a.aulaId === aula.aulaId
                                ? "font-semibold text-on-surface"
                                : "font-normal text-on-surface-variant"
                            }`}
                          >
                            {a.nombre}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Desplegable>
                )}

                <Desplegable
                  etiqueta={
                    <>
                      <span className="text-sm font-normal leading-5 text-on-surface-variant">
                        Ordenar por:
                      </span>
                      <span className="text-sm font-bold leading-5 text-on-surface">
                        {orden.rotulo}
                      </span>
                    </>
                  }
                  className="rounded-lg pl-3 pr-2"
                >
                  <ul className="flex flex-col p-1">
                    {ORDENES.map((o) => (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => setOrden(o)}
                          className={`w-full rounded-lg px-2.5 py-2 text-left text-sm leading-5 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
                            o.id === orden.id
                              ? "font-semibold text-on-surface"
                              : "font-normal text-on-surface-variant"
                          }`}
                        >
                          {o.rotulo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </Desplegable>
              </div>

              {/* Listado */}
              {(cargando || cargandoAulas) && posts.length === 0 ? (
                <ForoEsqueleto />
              ) : posts.length === 0 ? (
                <EstadoVacio
                  Icono={MessageSquareText}
                  titulo="Todavía no hay publicaciones"
                  descripcion="Sé la primera persona en iniciar una conversación para tu aula."
                  accion="Crear publicación"
                  onAccion={() => setComponiendo(true)}
                />
              ) : visibles.length === 0 ? (
                <EstadoVacio
                  Icono={Search}
                  titulo="No hay publicaciones que coincidan"
                  descripcion="Probá cambiando la búsqueda o quitando algún filtro."
                  accion="Restablecer filtros"
                  compacto
                  onAccion={() => {
                    setBusqueda("");
                    setFiltros([]);
                  }}
                />
              ) : (
                <ul className="flex flex-col">
                  {visibles.map((post) => (
                    <li key={post.id} className="py-1">
                      <TarjetaPost
                        post={post}
                        onVotar={() => {
                          /* Se vota en el servidor y se relee: el contador es
                             de todos, no un número local que sube en una
                             pantalla y en ninguna otra. */
                          void votar("post", post.id).then(recargar);
                        }}
                        onFijar={() => {
                          void fijar(post.id, !post.fijado).then(recargar);
                        }}
                        onEliminar={() => {
                          void eliminarPost(post.id).then(recargar);
                        }}
                        estiloDe={estiloDe}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* ── Comunidad ────────────────────────────────────────────
                Una línea gris delgada, de todo el alto, la separa del hilo. */}
            <div className="hidden border-l border-outline-variant pl-8 xl:block">
              <PanelComunidad comunidad={comunidadAula} />
            </div>
          </div>
        </main>
      </div>

      {componiendo && (
        <DialogoNuevoPost
          materias={materias}
          tipos={tipos}
          onCerrar={() => setComponiendo(false)}
          onPublicar={(datos) =>
            /* Se devuelve la promesa: el diálogo espera la respuesta, se
               cierra solo si el post se creó y, si el servidor lo rechaza,
               se queda abierto con el motivo. Antes se cerraba en el acto y
               el error se perdía: el post no aparecía y nadie decía por qué. */
            publicar({
              titulo: datos.titulo,
              cuerpo: datos.cuerpo,
              /* Al servidor viajan los identificadores, no los nombres. */
              categoriaIds: idsDe(datos.categorias),
              aulaId: aula?.aulaId,
            }).then(() => {
              setComponiendo(false);
              recargar();
            })
          }
        />
      )}
    </div>
  );
}

/**
 * Fila del listado. El enlace cubre toda la tarjeta —así se abre haciendo
 * clic en cualquier parte— y los controles se montan por encima, que es la
 * forma de tener botones dentro de algo clicable sin anidar un botón en un
 * enlace.
 */
function TarjetaPost({
  post,
  onVotar,
  onFijar,
  onEliminar,
  estiloDe,
}: {
  post: PostForo;
  onVotar: () => void;
  onFijar: () => void;
  onEliminar: () => void;
  estiloDe: (nombre: string) => EstiloCategoria;
}) {
  const [copiado, setCopiado] = useState(false);

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(
        new URL(recurso(`foro/${post.id}`), window.location.origin).href,
      );
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1600);
    } catch {
      /* Sin permiso de portapapeles no hay nada que hacer: se ignora. */
    }
  };

  return (
    /* Un tema fijado se despega del resto con su fondo pastel, que es lo
       primero que se ve al entrar al foro. */
    <article
      className={`group relative px-4 py-3 transition-colors ${
        post.fijado
          ? `mb-1 ${FONDO_FIJADO} hover:brightness-[0.99]`
          : "rounded-lg border-b border-outline-variant hover:bg-surface-container"
      }`}
    >
      <Link
        to={`/foro/${post.id}`}
        aria-label={post.titulo}
        className="absolute inset-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />

      <div className="pointer-events-none relative flex flex-col gap-1.5">
        {post.fijado && <EtiquetaFijado />}

        {/* Quién y cuándo */}
        <div className="flex flex-wrap items-center gap-[7px]">
          <Avatar nombre={post.autor} />
          <span className="text-[13px] font-bold leading-5 text-on-surface">
            {post.autor}
          </span>
          {post.docente && <EtiquetaDocente sobreAcento={post.fijado} />}
          <span className="text-[13px] leading-5 text-on-surface-variant opacity-60">
            ·
          </span>
          <span className="text-[13px] font-normal leading-5 text-on-surface-variant">
            {post.hace}
          </span>
        </div>

        {/* Título, etiquetas y adelanto */}
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[19px] font-bold leading-7 text-on-surface">
            {post.titulo}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 py-0.5">
            {post.categorias.map((nombre) => (
              <EtiquetaCategoria key={nombre} nombre={nombre} estilo={estiloDe(nombre)} />
            ))}
          </div>

          <p className="line-clamp-2 text-sm font-normal leading-[22px] text-on-surface-variant">
            {textoPlano(post.cuerpo)}
          </p>
        </div>

        {/* Acciones */}
        <div className="pointer-events-auto flex w-fit items-center gap-2 pt-1.5">
          <PildoraVoto
            votos={post.votos}
            votado={post.votado ?? false}
            onClick={onVotar}
          />
          <PildoraRespuestas
            cantidad={post.respuestas.length}
            to={`/foro/${post.id}`}
          />
          {post.puedoModerar && (
            <>
              <BotonFijar fijado={post.fijado ?? false} onClick={onFijar} />
              <BotonEliminar etiqueta={`el tema «${post.titulo}»`} onConfirmar={onEliminar} />
            </>
          )}
        </div>
      </div>

      {/* Copiar enlace: aparece al pasar por encima, como en el diseño */}
      <button
        type="button"
        onClick={copiarEnlace}
        title={copiado ? "Enlace copiado" : "Copiar enlace al post"}
        aria-label={copiado ? "Enlace copiado" : "Copiar enlace al post"}
        className={`absolute right-4 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg outline-none transition-opacity hover:bg-surface-container focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 ${
          copiado ? "opacity-100" : "opacity-0"
        }`}
      >
        <Link2
          size={17}
          strokeWidth={1.75}
          className={copiado ? "text-primary" : "text-on-surface-variant"}
        />
      </button>
    </article>
  );
}

/**
 * Menú que cuelga de un botón. Se cierra con Escape o al hacer clic fuera,
 * igual que el menú de cuenta de la barra superior.
 */
function Desplegable({
  etiqueta,
  className = "",
  cerrarAlElegir = true,
  children,
}: {
  etiqueta: React.ReactNode;
  /** Marco del disparador: cada uno del foro tiene el suyo. */
  className?: string;
  /**
   * Los menús de una sola opción se cierran al elegir; el de categorías no,
   * porque se marcan varias casillas seguidas.
   */
  cerrarAlElegir?: boolean;
  children: React.ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;

    const fuera = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setAbierto(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };

    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        className={`flex h-[34px] items-center gap-1.5 px-3.5 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${className}`}
      >
        {etiqueta}
        <ChevronDown
          size={15}
          strokeWidth={1.75}
          className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${
            abierto ? "rotate-180" : ""
          }`}
        />
      </button>

      {abierto && (
        <div
          role="menu"
          onClick={cerrarAlElegir ? () => setAbierto(false) : undefined}
          className="absolute right-0 top-9 z-30 overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-lg"
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Un apartado del filtro: el rótulo del eje y sus casillas. Marcar varias
 * dentro del mismo apartado suma —vale cualquiera de ellas—, y lo marcado en
 * los dos apartados se cruza.
 */
function ApartadoFiltro({
  rotulo,
  categorias,
  marcadas,
  onAlternar,
}: {
  rotulo: string;
  categorias: CategoriaForo[];
  marcadas: string[];
  onAlternar: (id: string) => void;
}) {
  return (
    <div className="flex flex-col">
      <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant">
        {rotulo}
      </p>

      {categorias.map((c) => {
        const marcada = marcadas.includes(c.nombre);
        return (
          <button
            key={c.id}
            type="button"
            role="menuitemcheckbox"
            aria-checked={marcada}
            onClick={() => onAlternar(c.nombre)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-sm leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              marcada ? "bg-surface-container" : "hover:bg-surface-container"
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                marcada
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline bg-surface"
              }`}
            >
              {marcada && <Check size={11} strokeWidth={3} />}
            </span>

            <c.Icono
              size={15}
              strokeWidth={1.5}
              className={`shrink-0 ${marcada ? "text-primary" : "text-outline"}`}
            />

            <span
              className={`truncate ${marcada ? "font-medium text-primary" : "font-normal text-on-surface"}`}
            >
              {c.nombre}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Las fichas de un eje dentro del diálogo de publicación. */
function FichasCategoria({
  rotulo,
  categorias,
  marcadas,
  onAlternar,
  bordeMarcado = false,
}: {
  rotulo: string;
  categorias: CategoriaForo[];
  marcadas: string[];
  onAlternar: (id: string) => void;
  /** La ficha marcada se rodea con el color del texto, que cambia con el tema. */
  bordeMarcado?: boolean;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="pb-2 text-[11px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant">
        {rotulo}
      </legend>

      <div className="flex flex-wrap gap-1.5">
        {categorias.map((c) => {
          const marcada = marcadas.includes(c.nombre);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={marcada}
              onClick={() => onAlternar(c.nombre)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[13px] font-medium leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                marcada
                  ? `${bordeMarcado ? "border-on-surface" : "border-transparent"} ${c.clase}`
                  : "border-outline-variant text-on-surface-variant hover:bg-surface-container"
              }`}
            >
              <c.Icono size={13} strokeWidth={2} className="shrink-0" />
              {c.nombre}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Composición de un post nuevo: título, categorías y cuerpo. */
/** Lo que admite el servidor para el título de un post. */
const TITULO_MINIMO = 5;
const TITULO_MAXIMO = 200;

function DialogoNuevoPost({
  materias,
  tipos,
  onCerrar,
  onPublicar,
}: {
  materias: CategoriaForo[];
  tipos: CategoriaForo[];
  onCerrar: () => void;
  onPublicar: (datos: {
    titulo: string;
    cuerpo: string;
    categorias: string[];
  }) => Promise<unknown>;
}) {
  const [titulo, setTitulo] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onCerrar]);

  const alternar = (nombre: string) =>
    setCategorias((cs) =>
      cs.includes(nombre) ? cs.filter((x) => x !== nombre) : [...cs, nombre],
    );

  /* Las mismas reglas que el servidor: un título de 5 a 200 caracteres y
     un mensaje que no esté vacío. Con un título más corto el servidor
     rechazaba el post, y el diálogo no lo decía. */
  const largoTitulo = titulo.trim().length;
  const tituloCorto = largoTitulo > 0 && largoTitulo < TITULO_MINIMO;
  const listo =
    largoTitulo >= TITULO_MINIMO &&
    largoTitulo <= TITULO_MAXIMO &&
    cuerpo.trim().length > 0 &&
    !enviando;

  const enviar = async () => {
    setEnviando(true);
    setError("");
    try {
      await onPublicar({ titulo: titulo.trim(), cuerpo: cuerpo.trim(), categorias });
    } catch (problema) {
      setError(mensajeAmable(problema));
      setEnviando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nuevo post"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (listo) void enviar();
        }}
        className="flex w-full max-w-[560px] flex-col gap-4 rounded-xl border border-outline-variant bg-surface p-6 sombra-modal"
      >
        <h2 className="text-xl font-bold leading-7 text-on-surface">
          Nuevo post
        </h2>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold leading-5 text-on-surface">
            Título
          </span>
          <input
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value);
              setError("");
            }}
            maxLength={TITULO_MAXIMO}
            placeholder="¿Sobre qué querés hablar?"
            aria-invalid={tituloCorto}
            aria-describedby="pista-titulo"
            autoFocus
            className="h-10 rounded-lg border border-outline-variant bg-surface-container px-3.5 text-[15px] text-on-surface outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary"
          />
          <span
            id="pista-titulo"
            className={`text-xs leading-4 ${
              tituloCorto ? "text-error" : "text-on-surface-variant"
            }`}
          >
            {tituloCorto
              ? `${TITULO_MINIMO - largoTitulo === 1 ? "Falta 1 carácter" : `Faltan ${TITULO_MINIMO - largoTitulo} caracteres`}: el título necesita al menos ${TITULO_MINIMO}.`
              : `Mínimo ${TITULO_MINIMO} caracteres.`}
          </span>
        </label>

        {/* Los mismos dos ejes del filtro, para etiquetar igual que se busca */}
        <FichasCategoria
          rotulo="Categoría"
          categorias={materias}
          marcadas={categorias}
          onAlternar={alternar}
        />

        <FichasCategoria
          rotulo="Tipo de hilo"
          categorias={tipos}
          marcadas={categorias}
          onAlternar={alternar}
          bordeMarcado
        />

        {/* No es un <label>: dentro van los botones de formato, y un clic en
            ellos no debe acabar enfocando el campo por la etiqueta. */}
        <div className="flex flex-col gap-1.5">
          <span id="rotulo-mensaje" className="text-sm font-semibold leading-5 text-on-surface">
            Mensaje
          </span>
          <EditorForo
            valor={cuerpo}
            onCambio={setCuerpo}
            filas={5}
            etiquetadoPor="rotulo-mensaje"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-error-container px-3.5 py-2.5 text-sm font-medium leading-5 text-on-error-container"
          >
            No se pudo publicar: {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="flex h-9 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-[15px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!listo}
            className="flex h-9 items-center rounded-[7px] bg-action px-5 text-[15px] font-medium text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </form>
    </div>
  );
}
