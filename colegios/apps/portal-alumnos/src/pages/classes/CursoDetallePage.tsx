import { Suspense, useMemo, useState } from "react";
import {
  Navigate,
  Outlet,
  useMatch,
  useNavigate,
  useParams,
} from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import TopNavBar from "../../components/layout/TopNavBar";
import TagEnVivo from "../../components/curso/TagEnVivo";
import Temario from "../../components/curso/Temario";
import { FILTROS, type Filtro } from "../../components/curso/filtros";
import { LectorEsqueleto } from "../../components/esqueletos/Curso";
import { EstadoCarga, useRefrescoVisible } from "@kooaly/api";
import { useCursosInicio } from "../../datos";
import { useCursoDetalle } from "../../datos/curso";
import type { TipoItem } from "../../data/cursos";
import type { ContextoCurso } from "./curso/ContextoCurso";
import { recorridoDe, rutaDePieza, type Pieza } from "./curso/plan";

const TIPOS_DE_PIEZA: readonly string[] = [
  "leccion",
  "tarea",
  "evaluacion",
  "anuncio",
] satisfies TipoItem[];

/**
 * Sangría lateral de la página. Con el temario a la vista es el margen de
 * siempre; al ocultarlo, crece hasta dejar la columna de lectura centrada.
 * El tope de 1440px solo entra en juego en monitores muy anchos, donde una
 * columna de texto a todo lo ancho sería ilegible; por debajo de eso el
 * lector simplemente ocupa el ancho que dejaba el rail. Va como padding —y no como `max-width` con `mx-auto`—
 * porque el padding es una longitud y se puede animar; `max-width: none` no.
 * El `max()` evita que se vuelva negativa en pantallas angostas.
 */
const SANGRIA_ABIERTO = "px-6";
const SANGRIA_CERRADO = "px-6 lg:px-[max(1.5rem,calc((100%_-_1440px)/2))]";

/** Curva y duración que comparten el rail, el lector y la cabecera. */
const TRANSICION =
  "transition-[padding,width,margin,opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * La página de un curso: el marco, el temario a la izquierda y, a la derecha,
 * la pieza que indica la URL.
 *
 * Es una ruta de diseño (`/clases/:asignacionId`) con una hija por tipo de
 * pieza, cada una en su propio paquete y con su propio esqueleto. Aquí solo
 * vive lo que no cambia al pasar de una pieza a otra —el esquema del curso, el
 * temario y la barra de avance—, así que navegar dentro del curso no vuelve a
 * pedirlo ni a pintarlo.
 */
export default function CursoDetallePage() {
  const { asignacionId = "" } = useParams();
  const navegar = useNavigate();

  /* Solo el esquema: temario e índices, sin cuerpos ni consignas. */
  const {
    curso,
    noExiste,
    cargando,
    refrescandoTemario,
    error,
    recargar,
    recargarTemario,
    recargarAnuncios,
  } = useCursoDetalle(asignacionId);

  /* Publicar una lección o mover una tarea relee el plan. El gris se queda en
     la columna del temario: la cabecera del curso y el lector abierto a la
     derecha no se tocan, que es lo que antes hacía parecer que la página se
     recargaba entera. */
  const releyendoTemario = useRefrescoVisible(refrescandoTemario);

  /* Del horario real: hay clase en vivo si el bloque de ese curso cae ahora. */
  const { cursos: enCurso } = useCursosInicio();
  const enVivo = enCurso.find((c) => c.id === asignacionId)?.enVivo ?? undefined;

  /** La pieza abierta, tal como la dice la dirección. */
  const abierta = useMatch("/clases/:asignacionId/:tipo/:itemId");
  const tipoAbierto = abierta?.params.tipo;
  const idAbierto = abierta?.params.itemId;
  const activa = useMemo<Pieza | null>(
    () =>
      tipoAbierto && idAbierto && TIPOS_DE_PIEZA.includes(tipoAbierto)
        ? { tipo: tipoAbierto as TipoItem, id: idAbierto }
        : null,
    [tipoAbierto, idAbierto],
  );

  const recorrido = useMemo(() => recorridoDe(curso.plan), [curso.plan]);
  const indice = activa
    ? recorrido.findIndex((p) => p.tipo === activa.tipo && p.id === activa.id)
    : -1;

  const [filtro, setFiltro] = useState<Filtro>("Contenido");
  const [panelAbierto, setPanelAbierto] = useState(true);
  const [abiertosPorMano, setAbiertosPorMano] = useState<Record<string, boolean>>(
    {},
  );

  /** El módulo de lo que se está leyendo se abre solo; lo demás manda la mano. */
  const modulosAbiertos = useMemo(() => {
    const delActual =
      activa?.tipo === "leccion"
        ? curso.plan.find(
            (i) =>
              i.tipo === "modulo" &&
              i.modulo.lecciones.some((l) => l.id === activa.id),
          )
        : undefined;
    const base =
      delActual?.tipo === "modulo" ? { [delActual.modulo.id]: true } : {};
    return { ...base, ...abiertosPorMano };
  }, [curso.plan, activa, abiertosPorMano]);

  const alternarModulo = (id: string) =>
    setAbiertosPorMano((prev) => ({ ...prev, [id]: !modulosAbiertos[id] }));

  const irA = (delta: number) => {
    const destino = recorrido[indice + delta];
    if (destino) navegar(rutaDePieza(asignacionId, destino));
  };

  const contexto = useMemo<ContextoCurso>(
    () => ({
      curso,
      asignacionId,
      cargandoEsquema: cargando,
      recargarTemario,
      recargarAnuncios,
    }),
    [curso, asignacionId, cargando, recargarTemario, recargarAnuncios],
  );

  /* Un identificador que no es de un curso del alumno: se vuelve al inicio en
     lugar de dejar un marco vacío. */
  if (noExiste) return <Navigate to="/home" replace />;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main
          /* Mismo aura que la tarjeta del inicio (index.css), anclada arriba
             y limitada a 460px: tiñe la cabecera de azul y se apaga antes de
             llegar al temario. */
          className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-background pb-20 md:pb-0 ${
            enVivo ? "aura-en-vivo [--aura-alto:460px]" : ""
          }`}
        >
          {/* La primera carga la resuelven los esqueletos de temario y lector.
              Durante una recarga se conserva lo ya visible: un spinner de
              «Cargando el curso» interrumpía la lectura sin aportar contexto. */}
          {error && (
            <div
              className={`shrink-0 pb-3 ${panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO}`}
            >
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="el curso"
              />
            </div>
          )}

          {/* ── Cabecera del curso ───────────────────────────────── */}
          <header
            className={`flex shrink-0 items-center gap-3 py-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO
            }`}
          >
            <button
              type="button"
              onClick={() => setPanelAbierto((v) => !v)}
              aria-label={
                panelAbierto ? "Ocultar el temario" : "Mostrar el temario"
              }
              title={panelAbierto ? "Ocultar el temario" : "Mostrar el temario"}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary lg:flex"
            >
              {panelAbierto ? (
                <PanelLeftClose size={18} strokeWidth={1.75} />
              ) : (
                <PanelLeftOpen size={18} strokeWidth={1.75} />
              )}
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <h1 className="min-w-0 truncate text-2xl font-semibold leading-8 text-on-surface">
                {curso.titulo}
              </h1>
              {enVivo && <TagEnVivo />}
            </div>

            {enVivo && (
              <button
                type="button"
                disabled={!enVivo.url}
                title={
                  enVivo.url
                    ? `Unirse a la clase (${enVivo.franja})`
                    : "El docente todavía no publicó el enlace"
                }
                onClick={() => window.open(enVivo.url, "_blank", "noreferrer")}
                className="flex h-9 shrink-0 items-center gap-2 rounded-[7px] bg-action px-3 text-[13px] font-bold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {/* Punto latiendo: el halo exterior es el que se expande. */}
                <span className="relative flex h-[7px] w-[7px] shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-on-action opacity-70 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-[7px] w-[7px] rounded-full bg-on-action" />
                </span>
                Unirte a la clase
              </button>
            )}
          </header>

          {/* ── Cuerpo: temario + lector ─────────────────────────── */}
          <div
            className={`flex min-h-0 flex-1 overflow-hidden pb-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO
            }`}
          >
            {/* El temario vive dentro de una sola caja, con el mismo radio que
                el lector de la derecha. El fondo va un punto por debajo del de
                las tarjetas —gris claro en tema claro, más oscuro en el
                oscuro— para que estas se despeguen sin necesitar borde.
                Al ocultarlo no se desmonta: encoge su ancho hasta cero y se
                desvanece, que es lo que hace que el lector se deslice hacia el
                centro en vez de saltar. El hueco entre columnas lo pone el
                propio rail con su margen derecho, así desaparece con él. */}
            <aside
              className={`flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-low dark:bg-background ${TRANSICION} ${
                panelAbierto
                  ? "lg:mr-5 lg:w-[440px] lg:opacity-100"
                  : "lg:mr-0 lg:w-0 lg:invisible lg:opacity-0"
              }`}
            >
              {/* Filtros — franja blanca fija, separada por una hairline */}
              <div className="flex shrink-0 items-start gap-2 border-b border-outline-variant bg-surface py-2 pl-4 pr-2">
                {FILTROS.map((f) => {
                  const activo = f === filtro;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFiltro(f)}
                      aria-pressed={activo}
                      /* El chip se hunde un poco mientras se lo mantiene
                         apretado y al soltar ya aparece con su color nuevo:
                         el gesto es el que marca el cambio, no un recorrido. */
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold leading-4 outline-none transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-95 focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${
                        activo
                          ? "border border-transparent bg-primary-container text-primary"
                          : "border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>

              {/* Lista — el `py` interior no es estético: el halo del módulo
                  desplegado se derrama unos 12px fuera de su caja, y sin ese
                  aire lo recorta el borde de la zona que se desplaza.

                  El `mb` es lo mínimo que despeja la flecha inferior de la
                  barra: con el radio de 20px, la curva de la esquina llega
                  hasta unos 6px por debajo del glifo. Menos que eso y la
                  flecha sale cortada; más, y se desperdicia alto de lista. */}
              <div className="scroll-con-flechas mb-1.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3">
                <Temario
                  curso={curso}
                  filtro={filtro}
                  activa={activa}
                  cargando={cargando}
                  releyendo={releyendoTemario}
                  abiertos={modulosAbiertos}
                  onAlternar={alternarModulo}
                />
              </div>
            </aside>

            {/* Columna derecha: el lector y, debajo, la barra de avance. La
                barra vive acá dentro —y no al pie de la página— para que solo
                ocupe el ancho del lector; el temario, que es más alto, sigue
                de largo a su izquierda. */}
            <div className="hidden min-w-0 flex-1 flex-col lg:flex">
              {/* La caja no es la que se desplaza: lo hace un hijo separado de
                  los cantos por un margen. Si desplazara la caja, las flechas
                  de la barra caerían justo sobre las esquinas redondeadas y
                  asomarían fuera del componente. */}
              <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface">
                <div className="scroll-con-flechas mb-3 mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {/* Cada pieza es su propio paquete: se descarga al abrirla.
                      Mientras baja, el mismo esqueleto que usará al pedir sus
                      datos, para que el lector no parpadee entre uno y otro. */}
                  <Suspense fallback={<LectorEsqueleto />}>
                    <Outlet context={contexto} />
                  </Suspense>
                </div>
              </section>

              {/* ── Barra de avance ─────────────────────────────── */}
              <div className="flex shrink-0 items-center gap-4 pt-4">
                <span className="shrink-0 text-sm font-medium text-on-surface">
                  {curso.progreso}%
                </span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-container">
                  <div
                    className="h-full rounded-full bg-inverse-surface transition-[width] duration-500 ease-out"
                    style={{ width: `${curso.progreso}%` }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => irA(-1)}
                  disabled={indice <= 0}
                  className="h-9 shrink-0 rounded-[7px] border border-outline-variant bg-surface px-5 text-sm font-semibold text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  onClick={() => irA(1)}
                  disabled={indice < 0 || indice >= recorrido.length - 1}
                  className="h-9 shrink-0 rounded-[7px] bg-action px-5 text-sm font-semibold text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

    </div>
  );
}
