import { useRotuloPeriodo, recurso } from "@kooaly/api"
import { Link } from "react-router-dom";
import {
  ChevronDown,
  Check,
  Circle,
  FileText,
  Clock,
  Play,
  Info,
  ClipboardCheck,
  Megaphone,
} from "lucide-react";
import type {
  Anuncio,
  Entrega,
  Evaluacion,
  Leccion,
  Modulo,
} from "../../data/curso-detalle";

/**
 * Las tarjetas del temario de un curso.
 *
 * Cada una es un enlace a su propia dirección: abrir una lección, una tarea,
 * una evaluación o un aviso es navegar, no cambiar un estado de la página. Por
 * eso se pueden abrir en otra pestaña, recargar y compartir, y por eso solo se
 * pide al servidor lo que se abre.
 */


/**
 * Tarjeta de módulo. Cuando contiene la lección que se está leyendo se
 * remarca con un halo del color de acento, que es lo que la separa del resto
 * de la columna.
 */
export function TarjetaModulo({
  modulo,
  abierto,
  onAlternar,
  leccionActivaId,
  rutaLeccion,
}: {
  modulo: Modulo;
  abierto: boolean;
  onAlternar: () => void;
  leccionActivaId?: string;
  /** Dirección de una lección: cada una se abre por su propia URL. */
  rutaLeccion: (id: string) => string;
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  const completadas = modulo.lecciones.filter(
    (l) => l.estado === "completada",
  ).length;
  const avance = modulo.lecciones.length
    ? completadas / modulo.lecciones.length
    : 0;

  return (
    <div
      /* El módulo va sin contorno: lo separa del lienzo la sombra, no un
         borde. Las pre-entregas sí lo llevan, y ese contraste es lo que
         distingue los dos tipos de tarjeta en la columna.
         En oscuro ninguna sombra se ve contra el negro, así que la tarjeta se
         despega por relleno: un gris un paso más claro que el rail.
         El halo de acento es la marca de «desplegado»: cerrado nunca lo
         lleva, aunque contenga la lección que se está leyendo. */
      className={`group shrink-0 overflow-hidden rounded-2xl bg-surface transition-[box-shadow,background-color] duration-200 dark:bg-surface-container-lowest ${
        abierto
          ? "shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10),0_0_0_1px_var(--color-brand-a30)]"
          : "shadow-sm hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low"
      }`}
    >
      {/* Cabecera */}
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        /* Al pasar el mouse la cabecera se oscurece apenas un punto: quien
           marca la selección es la sombra, no el relleno. */
        className={`flex w-full items-center gap-2.5 px-3.5 py-3 text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-primary ${
          abierto
            ? "bg-surface-container-low"
            : "bg-surface group-hover:bg-surface-container-low dark:bg-surface-container-lowest dark:group-hover:bg-surface-container-low"
        }`}
      >
        <AnilloAvance
          valor={avance}
          completadas={completadas}
          total={modulo.lecciones.length}
        />

        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold leading-4 text-on-surface-variant">
            {rotuloPeriodo} {modulo.numero}
          </span>
          <span className="block truncate text-sm font-bold leading-5 text-on-surface">
            {modulo.titulo}
          </span>
        </span>

        <ChevronDown
          size={20}
          strokeWidth={1.67}
          className={`shrink-0 text-on-surface-variant transition-transform duration-300 ${
            abierto ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Cuerpo */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          abierto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col gap-2 border-t border-outline-variant/70 px-3.5 pb-3.5 pt-1.5">
            <div className="flex flex-col gap-0.5">
              {modulo.lecciones.map((leccion) => (
                <FilaLeccion
                  key={leccion.id}
                  leccion={leccion}
                  activa={leccion.id === leccionActivaId}
                  to={rutaLeccion(leccion.id)}
                />
              ))}
            </div>

            {modulo.podcast && (
              <TarjetaPodcast
                episodio={modulo.podcast.episodio}
                titulo={modulo.podcast.titulo}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Anillo de avance del módulo: se rellena en verde con cada material leído. */
function AnilloAvance({
  valor,
  completadas,
  total,
}: {
  valor: number;
  completadas: number;
  total: number;
}) {
  const radio = 8.75;
  const circunferencia = 2 * Math.PI * radio;
  /* Aunque el servidor siempre devuelve estados válidos, se acota el valor
     para que un dato incompleto nunca dibuje un anillo fuera de su recorrido. */
  const avance = Math.max(0, Math.min(1, valor));

  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6 shrink-0 -rotate-90"
      role="img"
      aria-label={`${completadas} de ${total} materiales leídos`}
    >
      <circle
        cx="12"
        cy="12"
        r={radio}
        fill="none"
        strokeWidth="2.5"
        className="stroke-outline-variant"
      />
      <circle
        cx="12"
        cy="12"
        r={radio}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="stroke-success transition-[stroke-dashoffset] duration-500"
        strokeDasharray={circunferencia}
        strokeDashoffset={circunferencia * (1 - avance)}
      />
    </svg>
  );
}

function FilaLeccion({
  leccion,
  activa,
  to,
}: {
  leccion: Leccion;
  activa: boolean;
  to: string;
}) {
  const completada = leccion.estado === "completada";

  return (
    <Link
      to={to}
      aria-current={activa ? "true" : undefined}
      /* Selección como la del rail lateral: el elegido se rellena con un gris
         más marcado que el del hover, así los dos estados no se confunden. */
      className={`flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        activa ? "bg-outline-variant" : "hover:bg-surface-container"
      }`}
    >
      {/* Glifo suelto, de trazo grueso: verde al estar hecha, círculo vacío
          mientras siga pendiente. */}
      {completada ? (
        <Check size={16} strokeWidth={2.5} className="shrink-0 text-success" />
      ) : (
        <Circle
          size={16}
          strokeWidth={2}
          className="shrink-0 text-on-surface-variant"
        />
      )}

      <span
        className={`min-w-0 flex-1 truncate text-sm font-medium leading-[18.2px] ${
          activa ? "text-on-surface" : "text-on-surface-variant"
        }`}
      >
        {leccion.titulo}
      </span>
    </Link>
  );
}

function TarjetaPodcast({
  episodio,
  titulo,
}: {
  episodio: string;
  titulo: string;
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  return (
    <div className="flex items-center gap-2.5 rounded-[12px] border border-outline-variant bg-surface bg-gradient-to-b from-brand-a20 to-transparent px-3 py-2.5 shadow-sm">
      {/* Decorativa: el rótulo de al lado ya dice que es un podcast. */}
      <img
        src={recurso('/ilustraciones/auriculares.png')}
        alt=""
        aria-hidden
        className="h-[42px] w-[42px] shrink-0 object-contain"
      />

      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-bold uppercase leading-[13px] tracking-[0.84px] text-primary">
          Podcast del {rotuloPeriodo.toLowerCase()}
        </span>
        <span className="block truncate text-[12.5px] font-semibold leading-4 text-on-surface">
          {episodio} · {titulo}
        </span>
      </span>

      <button
        type="button"
        aria-label={`Reproducir ${episodio}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Play size={14} strokeWidth={1.17} fill="currentColor" />
      </button>
    </div>
  );
}

/**
 * Tarjeta de evaluación: misma caja que la pre-entrega, para que se lean como
 * hermanas dentro del plan, pero con su propio icono y sus propios estados.
 */
export function TarjetaEvaluacion({
  evaluacion,
  activa,
  to,
}: {
  evaluacion: Evaluacion;
  activa: boolean;
  to: string;
}) {
  /* Un tono por estado: gris apagado si aún no se habilita, gris normal si
     está por rendir, ámbar mientras se corrige y verde con la nota puesta. */
  const tono = {
    "No habilitada": "bg-surface-container text-on-surface-variant",
    Pendiente: "bg-surface-container text-on-surface",
    Rendida: "bg-warning-container text-on-warning-container",
    Aprobada: "bg-success-container text-on-success-container",
  }[evaluacion.estado];

  return (
    <Link
      to={to}
      aria-current={activa ? "true" : undefined}
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? "border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]"
          : "border-transparent shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <ClipboardCheck
            size={17}
            strokeWidth={1.24}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">
            {evaluacion.titulo}
          </span>
        </span>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${tono}`}
        >
          {evaluacion.estado}
        </span>
      </div>

      <div aria-hidden className="h-px w-full bg-outline-variant" />

      <div className="flex w-full items-center gap-2">
        <Info
          size={14}
          strokeWidth={1.02}
          className="shrink-0 text-on-surface-variant"
        />
        <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
          {evaluacion.detalle}
        </span>
      </div>
    </Link>
  );
}

/**
 * Rótulo de bimestre de los filtros: el nombre y una línea que corre hasta el
 * borde, para agrupar sin necesitar una caja.
 */
export function RotuloModulo({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex shrink-0 items-center gap-3 pt-1">
      <span className="shrink-0 text-sm font-normal leading-5 text-on-surface-variant">
        {rotulo}
      </span>
      <span aria-hidden className="h-px flex-1 bg-outline-variant" />
    </div>
  );
}

/**
 * Barra que separa dos bimestres. No llega a los bordes de la columna: queda
 * centrada y más corta, para que se lea como un respiro entre grupos y no
 * como el borde de una tarjeta.
 */
export function SeparadorBloque() {
  return (
    <div aria-hidden className="my-1 flex shrink-0 justify-center">
      <span className="h-0.5 w-[304px] max-w-full rounded-full bg-outline-variant" />
    </div>
  );
}

export function TarjetaEntrega({
  entrega,
  activa,
  to,
  unidad,
}: {
  entrega: Entrega;
  activa: boolean;
  to: string;
  /** Unidad que da nombre a la entrega cuando una vista necesita mostrarla. */
  unidad?: string;
}) {
  /* Un tono por estado: gris apagado si aún no se habilita, rojo si venció sin
     entregar, gris normal si está por entregar, ámbar mientras se revisa y
     verde ya corregida. */
  const tono = {
    "No habilitada": "bg-surface-container text-on-surface-variant",
    "Sin entregar": "bg-error-container text-on-error-container",
    Pendiente: "bg-surface-container text-on-surface",
    Entregada: "bg-warning-container text-on-warning-container",
    Corregida: "bg-success-container text-on-success-container",
  }[entrega.estado];

  return (
    /* Elegida, se marca con el contorno de acento —el mismo halo que el módulo
       desplegado—, que se apaga al pasar a otra. Sin elegir, mantiene el gesto
       de hover: sombra negra debajo y el relleno un punto más oscuro. */
    <Link
      to={to}
      aria-current={activa ? "true" : undefined}
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? "border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]"
          : "border-transparent shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <FileText
            size={17}
            strokeWidth={1.24}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">
            {entrega.titulo}
          </span>
        </span>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${tono}`}
        >
          {entrega.estado}
        </span>
      </div>

      <div aria-hidden className="h-px w-full bg-outline-variant" />

      <div className="flex w-full flex-col gap-2">
        {unidad && (
          <div className="flex w-full items-center gap-2">
            <Info
              size={14}
              strokeWidth={1.02}
              className="shrink-0 text-on-surface-variant"
            />
            <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
              Unidad: {unidad}
            </span>
          </div>
        )}

        <div className="flex w-full items-center gap-2">
          <Clock
            size={14}
            strokeWidth={1.02}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
            {entrega.disponibilidad}
          </span>
        </div>
      </div>
    </Link>
  );
}

/**
 * Tarjeta de aviso del docente: misma caja que la pre-entrega. Sin leer,
 * lleva una marca «Nuevo»; leído, queda apagado como el resto.
 */
export function TarjetaAnuncio({
  anuncio,
  activa,
  to,
}: {
  anuncio: Anuncio;
  activa: boolean;
  to: string;
}) {
  return (
    <Link
      to={to}
      aria-current={activa ? "true" : undefined}
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? "border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]"
          : "border-outline-variant shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:border-transparent dark:shadow-none dark:hover:bg-surface-container-low"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Megaphone
            size={17}
            strokeWidth={1.24}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">
            {anuncio.titulo}
          </span>
        </span>

        {!anuncio.leido && (
          <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold leading-3 text-primary">
            Nuevo
          </span>
        )}
      </div>

      <div aria-hidden className="h-px w-full bg-outline-variant" />

      <div className="flex w-full items-center gap-2">
        <Clock
          size={14}
          strokeWidth={1.02}
          className="shrink-0 text-on-surface-variant"
        />
        <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
          Publicado el {anuncio.fecha}
        </span>
      </div>
    </Link>
  );
}
