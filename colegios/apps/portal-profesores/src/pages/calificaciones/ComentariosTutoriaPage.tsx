import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, Check, Lock, LoaderCircle, Search } from "lucide-react";
import {
  api,
  Esqueleto,
  EstadoCarga,
  useUrlAvatar,
  type ComentarioDeAlumno,
} from "@kooaly/api";
import Sidebar from "../../components/layout/Sidebar";
import TopNavBar from "../../components/layout/TopNavBar";
import MobileNav from "../../components/layout/MobileNav";
import {
  useAutoguardado,
  useComentariosTutoria,
  type EstadoGuardado,
} from "../../datos/tutoria";
import "./calificaciones.css";

/* ────────────────────────────────────────────────────────────
   Comentarios de tutoría: uno por alumno, para su libreta.

   Cada comentario se guarda solo —un momento después de dejar
   de escribir, o al salir del campo—, así el tutor no tiene un
   botón que recordar ni la API recibe una petición por tecla.
   Lo escrito cuenta en el avance en el acto, antes de que el
   servidor confirme: es la parte optimista.

   Quién firma no viaja en la petición: el servidor lo toma del
   token, y la base rechaza la fila si no es el tutor del aula.

   Con el lenguaje del horario y de Actividades: un solo título a
   la izquierda, la leyenda, una línea gris bajo el avance, una
   cabecera gris por aula y una tarjeta por alumno —gris mientras
   falta, celeste cuando ya tiene comentario—.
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
          <div className="tutoria-pagina">
            {/* ── Encabezado, como el de «Tu Horario» ── */}
            <div className="calificaciones-encabezado">
              <Link to="/calificaciones" className="calificaciones-volver">
                <ArrowLeft size={14} strokeWidth={2} />
                Volver a Calificaciones
              </Link>
              <h1>Comentarios de tutoría</h1>
              <p>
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
              <div className="calificaciones-leyenda" aria-label="Estado de cada comentario">
                <span><i className="calificaciones-punto-escrito" aria-hidden />Escrito</span>
                <span><i className="calificaciones-punto-vacio" aria-hidden />Sin escribir</span>
              </div>
            </div>

            {/* ── Avance a la izquierda; búsqueda y avisos a la derecha ── */}
            <div className="calificaciones-barra">
              <div className="calificaciones-avance">
                {comentarios ? (
                  <>
                    <span
                      role="progressbar"
                      aria-label="Comentarios escritos"
                      aria-valuemin={0}
                      aria-valuemax={total}
                      aria-valuenow={hechos}
                      className="calificaciones-progreso"
                    >
                      <span style={{ width: `${total ? (hechos / total) * 100 : 0}%` }} />
                    </span>
                    <span>
                      <strong>{hechos} de {total}</strong> escritos
                    </span>
                  </>
                ) : (
                  <Esqueleto className="h-1.5 w-[180px] rounded-full" />
                )}
              </div>
              <div className="calificaciones-barra-derecha">
                {comentarios && !comentarios.abierta && (
                  <span className="calificaciones-nota">
                    <Lock size={13} strokeWidth={2} aria-hidden />
                    Solo lectura: se escriben en los siete días previos al cierre del periodo
                  </span>
                )}
                {total > 6 && (
                  <label className="calificaciones-buscar">
                    <Search size={14} strokeWidth={2} aria-hidden />
                    <input
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Buscar alumno"
                      aria-label="Buscar alumno"
                    />
                  </label>
                )}
              </div>
            </div>

            {error && (
              <div className="pt-4">
                <EstadoCarga cargando={false} error={error} recargar={recargar} que="los comentarios" />
              </div>
            )}

            <div className="calificaciones-cuerpo">
              {cargando && !comentarios ? (
                <ListaEsqueleto />
              ) : comentarios ? (
                comentarios.aulas.map((aula) => {
                  const visibles = aula.alumnos.filter(coincide);
                  const escritosAula = aula.alumnos.filter(
                    (a) => escritos[a.alumnoId] ?? a.comentario.trim() !== "",
                  ).length;
                  return (
                    <section key={aula.id} className="tutoria-aula" aria-labelledby={`aula-${aula.id}`}>
                      <h2 id={`aula-${aula.id}`}>
                        <span>{aula.nombre}</span>
                        <small>
                          {escritosAula} de {aula.alumnos.length}
                        </small>
                      </h2>
                      {aula.alumnos.length === 0 ? (
                        <p className="tutoria-vacia">
                          {aula.nombre} todavía no tiene alumnos matriculados.
                        </p>
                      ) : visibles.length === 0 ? (
                        <p className="tutoria-vacia">Ningún alumno coincide con «{busqueda.trim()}».</p>
                      ) : (
                        <div className="tutoria-tarjetas">
                          {visibles.map((alumno) => (
                            <TarjetaComentario
                              key={alumno.alumnoId}
                              alumno={alumno}
                              periodoId={comentarios.periodo.id}
                              editable={comentarios.abierta}
                              onInformar={informar}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })
              ) : null}
            </div>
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

  /* Una tarjeta pastel por alumno, como una clase del horario: gris mientras
     falta su comentario y celeste en cuanto tiene algo escrito. */
  const escrito = texto.trim() !== "";
  return (
    <article className={`tutoria-tarjeta${escrito ? " tutoria-tarjeta--escrito" : ""}`}>
      <div className="tutoria-tarjeta-cabecera">
        <RetratoAlumno alumno={alumno} />
        <span className="tutoria-tarjeta-nombre">
          <strong title={`${alumno.apellidos}, ${alumno.nombres}`}>
            {alumno.apellidos}, {alumno.nombres}
          </strong>
          <span>{alumno.codigo}</span>
        </span>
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
        />
      ) : (
        <p className="tutoria-tarjeta-texto">
          {texto || <span className="text-on-surface-variant">Sin comentario.</span>}
        </p>
      )}

      {editable && (
        <span
          className={`tutoria-tarjeta-contador${
            texto.length > MAXIMO - 40 ? " tutoria-tarjeta-contador--limite" : ""
          }`}
        >
          {texto.length}/{MAXIMO}
        </span>
      )}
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
        width={32}
        height={32}
        className="h-8 w-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  const banda = DEGRADADOS[Number(alumno.codigo.slice(-2)) % DEGRADADOS.length];
  return (
    <span
      aria-hidden
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white ${banda}`}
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
    <div aria-busy className="tutoria-aula">
      <Esqueleto className="mb-3 h-11 w-full rounded-[8px]" />
      <div className="tutoria-tarjetas">
        {Array.from({ length: 6 }, (_, i) => (
          <Esqueleto key={i} className="h-[150px] w-full rounded-[8px]" />
        ))}
      </div>
    </div>
  );
}
