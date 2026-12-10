import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, Check, Lock, LoaderCircle, Search } from "lucide-react";
import {
  api,
  Esqueleto,
  EstadoCarga,
  useUrlAvatar,
  type ComentarioDeAlumno,
  TITULO_PAGINA,
} from "@kooaly/api";
import Sidebar from "../../components/layout/Sidebar";
import TopNavBar from "../../components/layout/TopNavBar";
import MobileNav from "../../components/layout/MobileNav";
import {
  useAutoguardado,
  useComentariosTutoria,
  type EstadoGuardado,
} from "../../datos/tutoria";

/* ────────────────────────────────────────────────────────────
   Comentarios de tutoría: uno por alumno, para su libreta.

   Cada comentario se guarda solo —un momento después de dejar
   de escribir, o al salir del campo—, así el tutor no tiene un
   botón que recordar ni la API recibe una petición por tecla.
   Lo escrito cuenta en el avance en el acto, antes de que el
   servidor confirme: es la parte optimista.

   Quién firma no viaja en la petición: el servidor lo toma del
   token, y la base rechaza la fila si no es el tutor del aula.
   ──────────────────────────────────────────────────────────── */

/** Lo que admite la celda de la libreta: dos renglones generosos. */
const MAXIMO = 400;

const DEGRADADOS = [
  "from-[#2D6EF0] to-[#5C8FF5]",
  "from-[#5B54E8] to-[#7C5CFF]",
  "from-[#0E9F6E] to-[#22C58B]",
  "from-[#0E8FA5] to-[#22B8D4]",
];

const fechaLarga = (texto: string) =>
  new Date(`${texto}T12:00:00`).toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export default function ComentariosTutoriaPage() {
  const { comentarios, cargando, error, recargar } = useComentariosTutoria();
  const [busqueda, setBusqueda] = useState("");

  /* Qué alumnos ya tienen algo escrito —lo local, no lo confirmado— y
     cuáles tienen cambios que todavía no llegaron al servidor. */
  const [escritos, setEscritos] = useState<Record<string, boolean>>({});
  const [pendientes, setPendientes] = useState<Record<string, boolean>>({});
  const informar = useCallback((alumnoId: string, escrito: boolean, pendiente: boolean) => {
    setEscritos((e) => (e[alumnoId] === escrito ? e : { ...e, [alumnoId]: escrito }));
    setPendientes((p) => (p[alumnoId] === pendiente ? p : { ...p, [alumnoId]: pendiente }));
  }, []);

  /* Salir con algo sin guardar: el navegador pregunta. */
  const hayPendientes = Object.values(pendientes).some(Boolean);
  useEffect(() => {
    if (!hayPendientes) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [hayPendientes]);

  const alumnos = useMemo(
    () => comentarios?.aulas.flatMap((a) => a.alumnos) ?? [],
    [comentarios],
  );
  const total = alumnos.length;
  const hechos = alumnos.filter((a) => escritos[a.alumnoId] ?? a.comentario.trim() !== "").length;
  const texto = busqueda.trim().toLowerCase();
  const coincide = (a: ComentarioDeAlumno) =>
    !texto || `${a.nombres} ${a.apellidos} ${a.codigo}`.toLowerCase().includes(texto);

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="flex w-full max-w-[1024px] flex-col gap-6 px-6 pb-10 pt-8 sm:px-7">
            {/* ── Encabezado ── */}
            <div className="flex flex-col gap-2">
              <Link
                to="/calificaciones"
                className="mb-1 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft size={16} strokeWidth={2} />
                Volver a Calificaciones
              </Link>
              <h1 className={TITULO_PAGINA}>
                Comentarios de tutoría
              </h1>
              <p className="max-w-[720px] text-base font-medium leading-6 text-on-surface-variant">
                {comentarios ? (
                  <>
                    La retroalimentación de cada alumno para su libreta del{" "}
                    {comentarios.periodo.nombre}.{" "}
                    {comentarios.abierta
                      ? `Se puede escribir hasta el ${fechaLarga(comentarios.periodo.terminaEn)}; cada comentario se guarda solo.`
                      : "El plazo para escribirlos ya cerró."}
                  </>
                ) : (
                  "La retroalimentación de cada alumno para su libreta."
                )}
              </p>
            </div>

            <EstadoCarga cargando={false} error={error} recargar={recargar} que="los comentarios" />

            {cargando && !comentarios ? (
              <ListaEsqueleto />
            ) : comentarios ? (
              <>
                {/* ── Avance y búsqueda ── */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="h-1.5 w-40 overflow-hidden rounded-full bg-surface-container">
                      <span
                        className={`block h-full rounded-full transition-[width] duration-500 ${
                          total > 0 && hechos >= total ? "bg-success" : "bg-primary"
                        }`}
                        style={{ width: `${total ? (hechos / total) * 100 : 0}%` }}
                      />
                    </span>
                    <span className="text-[13px] font-semibold text-on-surface-variant">
                      {hechos} de {total} escritos
                    </span>
                  </div>
                  {total > 6 && (
                    <label className="flex h-9 w-[260px] items-center gap-2 rounded-[7px] border border-outline-variant bg-surface px-3 focus-within:border-primary">
                      <Search size={15} strokeWidth={2} className="text-on-surface-variant" />
                      <input
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar alumno"
                        className="min-w-0 flex-1 bg-transparent text-[13px] text-on-surface outline-none placeholder:text-on-surface-variant"
                      />
                    </label>
                  )}
                </div>

                {!comentarios.abierta && (
                  <p className="flex items-center gap-2 rounded-xl bg-surface-container-low px-4 py-3 text-[13px] font-medium text-on-surface-variant">
                    <Lock size={15} strokeWidth={2.25} />
                    Solo lectura: los comentarios se escriben en los siete días previos al cierre
                    del periodo.
                  </p>
                )}

                {comentarios.aulas.map((aula) => (
                  <section key={aula.id} className="flex flex-col gap-6">
                    {comentarios.aulas.length > 1 && (
                      <h2 className="text-[15px] font-bold text-on-surface">{aula.nombre}</h2>
                    )}
                    {aula.alumnos.length === 0 ? (
                      <p className="text-[13px] font-medium text-on-surface-variant">
                        {aula.nombre} todavía no tiene alumnos matriculados.
                      </p>
                    ) : (
                      aula.alumnos.filter(coincide).map((alumno) => (
                        <TarjetaComentario
                          key={alumno.alumnoId}
                          alumno={alumno}
                          periodoId={comentarios.periodo.id}
                          editable={comentarios.abierta}
                          onInformar={informar}
                        />
                      ))
                    )}
                  </section>
                ))}
              </>
            ) : null}
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}

function TarjetaComentario({
  alumno,
  periodoId,
  editable,
  onInformar,
}: {
  alumno: ComentarioDeAlumno;
  periodoId: string;
  editable: boolean;
  onInformar: (alumnoId: string, escrito: boolean, pendiente: boolean) => void;
}) {
  const guardar = useCallback(
    (comentario: string) =>
      api.guardarComentarioTutoria({ alumnoId: alumno.alumnoId, periodoId, comentario }),
    [alumno.alumnoId, periodoId],
  );
  const { texto, estado, cambiar, guardarYa, pendiente } = useAutoguardado(
    guardar,
    alumno.comentario,
  );

  useEffect(() => {
    onInformar(alumno.alumnoId, texto.trim() !== "", pendiente);
  }, [onInformar, alumno.alumnoId, texto, pendiente]);

  /* Sin tarjeta: el campo de escritura ya marca dónde va cada alumno, y una
     caja alrededor solo sumaba un borde más sobre el fondo. */
  return (
    <article className="flex gap-4">
      <RetratoAlumno alumno={alumno} />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="min-w-0 truncate text-[14px] font-semibold text-on-surface">
            {alumno.apellidos}, {alumno.nombres}
            <span className="ml-2 text-[11px] font-medium text-on-surface-variant">
              {alumno.codigo}
            </span>
          </p>
          <Estado estado={estado} alReintentar={guardarYa} />
        </div>

        {editable ? (
          <textarea
            value={texto}
            maxLength={MAXIMO}
            rows={3}
            onChange={(e) => cambiar(e.target.value)}
            onBlur={guardarYa}
            placeholder={`Cómo le fue a ${alumno.nombres} este periodo: logros, actitud y qué reforzar.`}
            aria-label={`Comentario para ${alumno.nombres} ${alumno.apellidos}`}
            className="w-full resize-none rounded-[10px] border border-outline-variant bg-surface px-3 py-2.5 text-[13px] leading-5 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary dark:bg-surface-container-lowest"
          />
        ) : (
          <p className="whitespace-pre-wrap text-[13px] leading-5 text-on-surface">
            {texto || (
              <span className="text-on-surface-variant">Sin comentario.</span>
            )}
          </p>
        )}

        {editable && (
          <p
            className={`self-end text-[11px] font-medium ${
              texto.length > MAXIMO - 40 ? "text-warning" : "text-on-surface-variant"
            }`}
          >
            {texto.length}/{MAXIMO}
          </p>
        )}
      </div>
    </article>
  );
}

/**
 * Foto del alumno o, si no tiene, sus iniciales sobre un degradado.
 *
 * La foto es privada: `useUrlAvatar` la baja con la sesión y la sirve como
 * blob. Mientras llega —o si falla— se ven las iniciales.
 */
function RetratoAlumno({ alumno }: { alumno: ComentarioDeAlumno }) {
  const foto = useUrlAvatar(alumno.avatarUrl);
  if (foto) {
    return (
      <img
        src={foto}
        alt=""
        width={36}
        height={36}
        className="h-9 w-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  const banda = DEGRADADOS[Number(alumno.codigo.slice(-2)) % DEGRADADOS.length];
  return (
    <span
      aria-hidden
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white ${banda}`}
    >
      {`${alumno.nombres[0] ?? ""}${alumno.apellidos[0] ?? ""}`.toUpperCase()}
    </span>
  );
}

/** Cómo va el guardado de un comentario, sin robar la vista. */
function Estado({ estado, alReintentar }: { estado: EstadoGuardado; alReintentar: () => void }) {
  const base = "flex shrink-0 items-center gap-1.5 text-[11px] font-semibold";
  switch (estado.tipo) {
    case "quieto":
      return null;
    case "pendiente":
      return <span className={`${base} text-on-surface-variant`}>Sin guardar</span>;
    case "guardando":
      return (
        <span className={`${base} text-on-surface-variant`}>
          <LoaderCircle size={13} strokeWidth={2.25} className="animate-spin" />
          Guardando…
        </span>
      );
    case "guardado":
      return (
        <span className={`${base} text-success`}>
          <Check size={13} strokeWidth={2.5} />
          Guardado ·{" "}
          {new Date(estado.en).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
        </span>
      );
    case "error":
      return (
        <span className={`${base} text-error`} title={estado.mensaje}>
          <AlertCircle size={13} strokeWidth={2.25} />
          No se guardó
          <button
            type="button"
            onClick={alReintentar}
            className="rounded px-1 text-primary underline-offset-2 hover:underline"
          >
            Reintentar
          </button>
        </span>
      );
  }
}

function ListaEsqueleto() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Esqueleto className="h-4 w-56 rounded-full" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-4">
          <Esqueleto className="h-9 w-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Esqueleto className="h-4 w-48" />
            <Esqueleto className="h-[76px] w-full rounded-[10px]" />
          </div>
        </div>
      ))}
    </div>
  );
}
