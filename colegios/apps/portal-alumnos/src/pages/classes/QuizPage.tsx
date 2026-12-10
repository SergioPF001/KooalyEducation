import { useEffect, useState } from "react";
import { useBlocker, useParams, useNavigate } from "react-router-dom";
import {
  CircleDot,
  BookOpen,
  ArrowRight,
  Grid2x2,
  Timer,
  Upload,
  FileText,
  X,
  Check,
  LoaderCircle,
} from "lucide-react";
import { EstadoCarga, useAdjuntos } from "@kooaly/api";
import TopNavBar from "../../components/layout/TopNavBar";
import ResultadoEvaluacion from "../../components/curso/ResultadoEvaluacion";
import ModalSalirEvaluacion from "../../components/curso/ModalSalirEvaluacion";
import MaterialEnunciado from "../../components/curso/MaterialEnunciado";
import { LeccionEsqueleto } from "../../components/esqueletos/Curso";
import { rutaItem } from "../../data/cursos";
import { rotuloTipo, type Pregunta, type Quiz } from "../../data/quiz";
import {
  estaRespondida,
  useEvaluacion,
  type Respuesta,
} from "../../datos/evaluacion";

/**
 * Cómo se pinta cada casilla del mapa de preguntas. No hay estados de acierto
 * ni de error a propósito: mientras se rinde no se adelanta la corrección, y
 * saber si vas bien o mal cambia cómo respondés lo que queda.
 */
type EstadoCasilla = "actual" | "respondida" | "pendiente";

const LETRAS = ["A", "B", "C", "D", "E", "F"];

/**
 * Rendir una evaluación.
 *
 * El cuestionario, el intento y el envío son del servidor: las preguntas que
 * se ven son las que puso el docente, y al terminar queda la entrega que el
 * temario del alumno y la lista de revisión del docente leen para saber que
 * esta evaluación ya está rendida.
 */
export default function QuizPage() {
  const { asignacionId = "", evaluacionId } = useParams();
  const navegar = useNavigate();

  const {
    quiz,
    fase,
    respuestas,
    restante,
    entrega,
    resumenIntento,
    intentosUsados,
    responder,
    abrir,
    enviar,
    cargando,
    error,
    recargar,
  } = useEvaluacion(evaluacionId);

  const [indice, setIndice] = useState(0);

  const alTemario = () =>
    navegar(rutaItem(asignacionId, "evaluacion", evaluacionId ?? ""));

  /*
   * Salir a mitad de examen por dentro del portal —otro enlace, el botón
   * atrás del navegador— se detiene acá para avisar que salir es enviar. Si
   * confirma, se envía con lo respondido y recién ahí sigue a donde iba.
   * Cerrar o recargar la pestaña lo cubre `useEvaluacion` con el aviso del
   * propio navegador.
   */
  const bloqueo = useBlocker(
    ({ currentLocation, nextLocation }) =>
      fase === "rindiendo" &&
      !enviar.enCurso &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  const [falloAlSalir, setFalloAlSalir] = useState(false);

  const quedarse = () => {
    setFalloAlSalir(false);
    if (bloqueo.state === "blocked") bloqueo.reset();
  };
  const salirYEnviar = async () => {
    setFalloAlSalir(false);
    const enviado = await enviar.ejecutar();
    if (!enviado) {
      setFalloAlSalir(true);
      return;
    }
    if (bloqueo.state === "blocked") bloqueo.proceed();
  };
  const salirSinEnviar = () => {
    setFalloAlSalir(false);
    if (bloqueo.state === "blocked") bloqueo.proceed();
  };

  const respondidasAhora = quiz
    ? quiz.preguntas.filter((p) => estaRespondida(p, respuestas)).length
    : 0;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 overflow-hidden bg-surface pb-20 md:pb-0">
          {cargando && !quiz ? (
            <div className="mx-auto w-full max-w-[672px] px-6 py-12">
              <LeccionEsqueleto />
            </div>
          ) : error || !quiz ? (
            <div className="mx-auto w-full max-w-[672px] px-6 py-12">
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="la evaluación"
              />
              {!error && (
                <p className="text-sm font-normal leading-6 text-on-surface-variant">
                  Esta evaluación todavía no tiene preguntas publicadas.
                </p>
              )}
            </div>
          ) : fase === "enviada" ? (
            /* Recién enviada: va sin `resultado`, así que muestra el estado
               «en calificación». La nota llega cuando el docente corrige, y
               entonces el mismo cierre se ve desde la evaluación del curso. */
            <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
              <ResultadoEvaluacion
                titulo="la evaluación"
                nota={entrega?.nota ?? undefined}
                respondidas={
                  resumenIntento?.respondidas ??
                  quiz.preguntas.filter((p) => estaRespondida(p, respuestas)).length
                }
                total={quiz.preguntas.length}
                duracionSegundos={resumenIntento?.duracionSegundos ?? undefined}
                onReintentar={
                  quiz.intentosMax > 1 && intentosUsados < quiz.intentosMax
                    ? () => void abrir.ejecutar()
                    : undefined
                }
                onTeoria={alTemario}
              />
            </div>
          ) : fase === "cerrando" ? (
            /* Un intento que quedó abierto de una salida anterior: se está
               enviando con lo autoguardado, y enseguida aparece el cierre. */
            <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 px-6 py-16 text-center">
              <LoaderCircle
                size={24}
                strokeWidth={2}
                className="animate-spin text-on-surface-variant"
              />
              <p className="text-sm font-medium leading-6 text-on-surface-variant">
                Saliste de esta evaluación antes de terminarla. Se está
                enviando con lo que habías respondido…
              </p>
            </div>
          ) : fase === "antes" ? (
            <Portada
              quiz={quiz}
              enCurso={abrir.enCurso}
              error={abrir.error ? "No se pudo abrir la evaluación." : null}
              onEmpezar={() => void abrir.ejecutar()}
              onVolver={alTemario}
            />
          ) : (
            <Rindiendo
              quiz={quiz}
              indice={indice}
              respuestas={respuestas}
              restante={restante}
              enviando={enviar.enCurso}
              onIr={setIndice}
              onResponder={responder}
              onTerminar={() => void enviar.ejecutar()}
            />
          )}
        </main>
      </div>

      {quiz && (
        <ModalSalirEvaluacion
          abierto={bloqueo.state === "blocked"}
          respondidas={respondidasAhora}
          total={quiz.preguntas.length}
          intentosRestantes={Math.max(0, quiz.intentosMax - intentosUsados)}
          enviando={enviar.enCurso}
          fallo={falloAlSalir}
          onQuedarse={quedarse}
          onSalir={() => void salirYEnviar()}
          onSalirSinEnviar={salirSinEnviar}
        />
      )}
    </div>
  );
}

/* ── Antes de empezar ────────────────────────────────────────────── */

/**
 * Lo que hay que saber antes de abrir el intento: cuántas preguntas, cuánto
 * tiempo y cuántos intentos quedan.
 *
 * El intento se abre acá y no al entrar en la página porque el reloj arranca
 * en ese momento y los intentos son contados: entrar por error gastaba el
 * único que tenía el alumno.
 */
function Portada({
  quiz,
  enCurso,
  error,
  onEmpezar,
  onVolver,
}: {
  quiz: Quiz;
  enCurso: boolean;
  error: string | null;
  onEmpezar: () => void;
  onVolver: () => void;
}) {
  const minutos = quiz.limiteSegundos
    ? Math.round(quiz.limiteSegundos / 60)
    : null;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <span className="w-fit rounded-full bg-surface-container px-3 py-1 text-[10px] font-bold uppercase leading-3 tracking-[1px] text-on-surface-variant">
          Evaluación
        </span>
        <h1 className="text-2xl font-bold leading-8 text-on-surface">
          {quiz.titulo}
        </h1>
      </div>

      <dl className="flex flex-col divide-y divide-outline-variant rounded-2xl border border-outline-variant">
        <Dato rotulo="Preguntas" valor={`${quiz.preguntas.length}`} />
        <Dato rotulo="Puntaje total" valor={`${quiz.puntajeTotal} puntos`} />
        <Dato
          rotulo="Tiempo"
          valor={minutos ? `${minutos} minutos` : "Sin límite"}
        />
        <Dato
          rotulo="Intentos"
          valor={quiz.intentosMax === 1 ? "Uno solo" : `${quiz.intentosMax}`}
        />
      </dl>

      <p className="text-sm font-normal leading-6 text-on-surface-variant">
        {minutos
          ? `Cuando estés listo, empieza la evaluación. Tendrás ${minutos} minutos para responder todas las preguntas.`
          : "Cuando estés listo, empieza la evaluación y responde todas las preguntas con calma."}
      </p>

      {/* La regla de salida se avisa antes de gastar el intento, no recién
          cuando el alumno ya quiere irse. */}
      <p className="rounded-2xl bg-surface-container-low px-4 py-3 text-[13px] font-medium leading-5 text-on-surface-variant">
        Una vez que empieces, si sales de la evaluación —con otro enlace, el
        botón atrás o cerrando la pestaña— se enviará con lo que hayas
        respondido hasta ese momento y contará como un intento.
      </p>

      {error && (
        <p className="rounded-2xl border border-error/30 bg-error-container p-4 text-sm font-medium leading-5 text-on-error-container">
          {error}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onEmpezar}
          disabled={enCurso}
          className="flex h-10 items-center justify-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCurso ? "Abriendo…" : "Empezar evaluación"}
          <ArrowRight size={16} strokeWidth={1.33} className="shrink-0" />
        </button>
        <button
          type="button"
          onClick={onVolver}
          className="flex h-10 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-sm font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          Volver al temario
        </button>
      </div>
    </div>
  );
}

function Dato({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="text-[13px] font-medium leading-5 text-on-surface-variant">
        {rotulo}
      </dt>
      <dd className="text-[13px] font-semibold leading-5 text-on-surface">
        {valor}
      </dd>
    </div>
  );
}

/* ── Rindiendo ───────────────────────────────────────────────────── */

function Rindiendo({
  quiz,
  indice,
  respuestas,
  restante,
  enviando,
  onIr,
  onResponder,
  onTerminar,
}: {
  quiz: Quiz;
  indice: number;
  respuestas: Record<string, Respuesta>;
  /** Segundos que quedan; nulo si la evaluación no tiene cronómetro. */
  restante: number | null;
  enviando: boolean;
  onIr: (i: number) => void;
  onResponder: (preguntaId: string, respuesta: Respuesta) => void;
  onTerminar: () => void;
}) {
  const pregunta = quiz.preguntas[indice];
  const esUltima = indice === quiz.preguntas.length - 1;
  const sinTiempo = restante !== null && restante <= 0;

  const respondidas = quiz.preguntas.filter((p) =>
    estaRespondida(p, respuestas),
  ).length;
  const avance = Math.round((respondidas / quiz.preguntas.length) * 100);

  /* Sin tiempo se cierra solo: dejar el examen abierto con el reloj en cero
     invita a seguir respondiendo algo que el servidor ya no va a puntuar. */
  useEffect(() => {
    if (sinTiempo && !enviando) onTerminar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sinTiempo]);

  if (!pregunta) return null;

  const avanzar = () => {
    if (esUltima) onTerminar();
    else onIr(indice + 1);
  };

  const estadoCasilla = (p: Pregunta, i: number): EstadoCasilla => {
    if (i === indice) return "actual";
    return estaRespondida(p, respuestas) ? "respondida" : "pendiente";
  };

  return (
    <>
      {/* ── Pregunta ─────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-[672px] flex-1 flex-col gap-10 px-6 py-12">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold leading-4 text-on-surface">
                <CircleDot size={14} strokeWidth={1.17} className="shrink-0" />
                {rotuloTipo(pregunta)}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-2.5 py-1 text-xs font-semibold leading-4 text-on-surface-variant">
                <BookOpen size={14} strokeWidth={1.17} className="shrink-0" />
                <span className="truncate">{quiz.titulo}</span>
              </span>
              <span className="rounded-full border border-outline-variant bg-surface px-2.5 py-1 text-xs font-semibold leading-4 text-on-surface-variant">
                {pregunta.puntaje} {pregunta.puntaje === 1 ? "punto" : "puntos"}
              </span>
            </div>

            <h1 className="p-2 text-2xl font-bold leading-[33px] text-on-surface">
              {pregunta.enunciado}
            </h1>
            {pregunta.ayuda && (
              <p className="whitespace-pre-wrap px-2 text-[15px] font-normal leading-7 text-on-surface">
                {pregunta.ayuda}
              </p>
            )}
            {/* El material del enunciado: cada archivo con su vista previa y
                su descarga. */}
            <MaterialEnunciado archivos={pregunta.archivos ?? []} />
          </div>

          {sinTiempo ? (
            <p className="rounded-2xl border border-error/30 bg-error-container p-4 text-sm font-medium leading-5 text-on-error-container">
              Se terminó el tiempo. Se están enviando tus respuestas.
            </p>
          ) : pregunta.tipo === "opcion" ? (
            <ListaOpciones
              pregunta={pregunta}
              respuesta={respuestas[pregunta.id]}
              onResponder={(r) => onResponder(pregunta.id, r)}
            />
          ) : pregunta.tipo === "texto" ? (
            <CampoTexto
              respuesta={respuestas[pregunta.id]}
              onResponder={(r) => onResponder(pregunta.id, r)}
            />
          ) : (
            <CampoArchivos
              key={pregunta.id}
              respuesta={respuestas[pregunta.id]}
              onResponder={(r) => onResponder(pregunta.id, r)}
            />
          )}
        </div>

        <div className="mx-auto flex w-full max-w-[672px] justify-end px-6 pb-7 pt-8">
          <button
            type="button"
            onClick={avanzar}
            disabled={enviando || (!estaRespondida(pregunta, respuestas) && !esUltima)}
            className="flex h-9 items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando
              ? "Enviando…"
              : esUltima
                ? "Terminar evaluación"
                : "Siguiente pregunta"}
            <ArrowRight size={16} strokeWidth={1.33} className="shrink-0" />
          </button>
        </div>
      </div>

      {/* ── Panel lateral ────────────────────────────────── */}
      <aside className="hidden w-[300px] shrink-0 flex-col gap-5 overflow-y-auto overscroll-contain border-l border-outline-variant px-6 py-8 lg:flex">
        {restante !== null && quiz.limiteSegundos !== null && (
          <Cronometro restante={restante} total={quiz.limiteSegundos} />
        )}

        <div className="flex flex-col gap-2.5 rounded-lg border border-outline-variant p-5">
          <div className="flex items-center gap-2">
            <Grid2x2
              size={14}
              strokeWidth={1.17}
              className="shrink-0 text-on-surface-variant"
            />
            <span className="text-[11px] font-bold uppercase leading-4 tracking-[1.1px] text-on-surface-variant">
              Mapa de preguntas
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <p className="text-sm leading-5">
              <span className="font-semibold text-on-surface">
                Pregunta {indice + 1}{" "}
              </span>
              <span className="font-normal text-on-surface-variant">
                de {quiz.preguntas.length}
              </span>
            </p>
            <span className="text-xs font-semibold leading-4 text-on-surface-variant">
              {avance}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-inverse-surface/20">
            <div
              className="h-full rounded-full bg-inverse-surface transition-[width] duration-300"
              style={{ width: `${avance}%` }}
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5 pt-1.5">
            {quiz.preguntas.map((p, i) => (
              <Casilla
                key={p.id}
                numero={i + 1}
                estado={estadoCasilla(p, i)}
                onClick={() => onIr(i)}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
            <Leyenda color="bg-on-surface-variant" texto="Respondida" />
            <Leyenda color="bg-outline-variant" texto="Sin responder" />
            <Leyenda color="bg-action" texto="Actual" />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-outline-variant bg-primary-container p-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface">
            <BookOpen size={18} strokeWidth={1.75} className="text-primary" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-xs font-bold uppercase leading-4 tracking-[0.3px] text-primary">
              Ayuda
            </span>
            <p className="text-xs font-normal leading-[19.5px] text-on-surface">
              Equivocarse es parte de aprender. Algunas preguntas admiten más de
              una respuesta correcta.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

/* ── Cuenta regresiva ────────────────────────────────────────────── */

/**
 * Tiempo que queda. Pasa a rojo en el último minuto, que es cuando el dato
 * deja de ser informativo y empieza a ser urgente.
 */
function Cronometro({ restante, total }: { restante: number; total: number }) {
  const minutos = Math.floor(restante / 60);
  const segundos = restante % 60;
  const apremia = restante <= 60;

  return (
    <div
      className={`flex flex-col gap-2 rounded-lg border p-5 ${
        apremia ? "border-error/40 bg-error-container" : "border-outline-variant"
      }`}
    >
      <div className="flex items-center gap-2">
        <Timer
          size={14}
          strokeWidth={1.17}
          className={`shrink-0 ${apremia ? "text-error" : "text-on-surface-variant"}`}
        />
        <span
          className={`text-[11px] font-bold uppercase leading-4 tracking-[1.1px] ${
            apremia ? "text-error" : "text-on-surface-variant"
          }`}
        >
          Tiempo restante
        </span>
      </div>

      <p
        className={`text-3xl font-bold leading-9 tabular-nums ${
          apremia ? "text-error" : "text-on-surface"
        }`}
      >
        {String(minutos).padStart(2, "0")}:{String(segundos).padStart(2, "0")}
      </p>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-inverse-surface/15">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ${
            apremia ? "bg-error" : "bg-inverse-surface"
          }`}
          style={{ width: `${Math.max(0, (restante / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}

/* ── Formas de responder ─────────────────────────────────────────── */

function ListaOpciones({
  pregunta,
  respuesta,
  onResponder,
}: {
  pregunta: Pregunta;
  respuesta?: Respuesta;
  onResponder: (r: Respuesta) => void;
}) {
  const elegidas = respuesta?.tipo === "opcion" ? respuesta.elegidas : [];

  const alternar = (id: string) => {
    if (!pregunta.multiple)
      return onResponder({ tipo: "opcion", elegidas: [id] });
    const siguiente = elegidas.includes(id)
      ? elegidas.filter((e) => e !== id)
      : [...elegidas, id];
    onResponder({ tipo: "opcion", elegidas: siguiente });
  };

  return (
    <div className="flex flex-col gap-3">
      {pregunta.opciones?.map((opcion, i) => {
        const marcada = elegidas.includes(opcion.id);
        return (
          <button
            key={opcion.id}
            type="button"
            onClick={() => alternar(opcion.id)}
            aria-pressed={marcada}
            className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              marcada
                ? "border-primary bg-primary-container"
                : "border-surface-container bg-surface hover:border-outline-variant hover:bg-surface-container-low"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold leading-4 ${
                marcada
                  ? "bg-action text-on-action"
                  : "bg-surface-container text-on-surface"
              }`}
            >
              {marcada && pregunta.multiple ? (
                <Check size={14} strokeWidth={3} />
              ) : (
                LETRAS[i]
              )}
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium leading-5 text-on-surface">
              {opcion.texto}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CampoTexto({
  respuesta,
  onResponder,
}: {
  respuesta?: Respuesta;
  onResponder: (r: Respuesta) => void;
}) {
  const texto = respuesta?.tipo === "texto" ? respuesta.texto : "";

  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        value={texto}
        onChange={(e) => onResponder({ tipo: "texto", texto: e.target.value })}
        rows={7}
        placeholder="Escribí tu respuesta…"
        className="w-full resize-y rounded-2xl border border-outline-variant bg-transparent px-4 py-3 text-sm font-normal leading-6 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
      />
    </div>
  );
}

/**
 * Pregunta que se responde adjuntando algo.
 *
 * Los archivos suben al elegirlos y lo que queda en la respuesta es su
 * identificador en el almacén: al terminar la evaluación solo viajan esos, que
 * es instantáneo aunque el trabajo pese veinte megas.
 */
function CampoArchivos({
  respuesta,
  onResponder,
}: {
  respuesta?: Respuesta;
  onResponder: (r: Respuesta) => void;
}) {
  const subida = useAdjuntos("entregas");
  const [arrastrando, setArrastrando] = useState(false);

  /* Lo subido se vuelca en la respuesta en cuanto el almacén confirma. Va en
     un efecto y no en el manejador del input porque la confirmación llega
     después, cuando la subida termina. */
  const listos = subida.idsListos.join(",");
  useEffect(() => {
    if (!subida.adjuntos.length) return;
    onResponder({
      tipo: "archivo",
      archivoIds: subida.idsListos,
      nombres: subida.adjuntos
        .filter((a) => a.archivoId)
        .map((a) => a.nombre),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listos]);

  const guardados = respuesta?.tipo === "archivo" ? respuesta.nombres : [];

  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          subida.agregar(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
          arrastrando
            ? "border-primary bg-primary-container"
            : "border-outline-variant bg-surface-container-low hover:border-primary hover:bg-surface-container"
        }`}
      >
        <input
          type="file"
          multiple
          onChange={(e) => {
            subida.agregar(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
        />
        <Upload
          size={24}
          strokeWidth={1.75}
          className="text-on-surface-variant"
        />
        <span className="text-base font-normal leading-6 text-on-surface-variant">
          Arrastrá un archivo o hacé click para seleccionar
        </span>
      </label>

      {subida.adjuntos.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {subida.adjuntos.map((archivo) => (
            <li
              key={archivo.id}
              className={`flex items-center gap-2.5 rounded-2xl border bg-surface px-3 py-2 ${
                archivo.error ? "border-error" : "border-outline-variant"
              }`}
            >
              <FileText
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-on-surface-variant"
              />
              {/* Un archivo que no se subió —por ejemplo, de más de 50 MB—
                  dice por qué en rojo, bajo su nombre: en gris junto al peso
                  pasaba por un dato más. */}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[13px] font-medium leading-5 text-on-surface">
                  {archivo.nombre}
                </span>
                {archivo.error && (
                  <span role="alert" className="text-xs font-medium leading-4 text-error">
                    {archivo.error}
                  </span>
                )}
              </span>
              {!archivo.error && (
                <span className="shrink-0 text-xs font-normal text-on-surface-variant">
                  {archivo.archivoId ? archivo.peso : "Subiendo…"}
                </span>
              )}
              <button
                type="button"
                onClick={() => subida.quitar(archivo.id)}
                aria-label={`Quitar ${archivo.nombre}`}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        /* Al volver a una pregunta ya respondida el subidor arranca vacío,
           pero la respuesta sigue guardada: se enseña lo que hay. */
        guardados.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {guardados.map((nombre) => (
              <li
                key={nombre}
                className="flex items-center gap-2.5 rounded-2xl border border-outline-variant bg-surface px-3 py-2"
              >
                <FileText
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-on-surface-variant"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-on-surface">
                  {nombre}
                </span>
                <Check size={14} strokeWidth={2.5} className="shrink-0 text-success" />
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

/* ── Mapa de preguntas ───────────────────────────────────────────── */

function Casilla({
  numero,
  estado,
  onClick,
}: {
  numero: number;
  estado: EstadoCasilla;
  onClick: () => void;
}) {
  const tono: Record<EstadoCasilla, string> = {
    actual:
      "border-action bg-action text-on-action shadow-[0_0_0_3px_var(--color-brand-a20)]",
    respondida: "border-outline bg-surface-container text-on-surface",
    pendiente: "border-outline-variant bg-surface text-on-surface-variant",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={estado === "actual" ? "true" : undefined}
      aria-label={`Ir a la pregunta ${numero}`}
      className={`flex h-[35px] items-center justify-center rounded-md border text-xs font-bold leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${tono[estado]}`}
    >
      {numero}
    </button>
  );
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 shrink-0 rounded-full ${color}`} />
      <span className="text-xs font-medium leading-4 text-on-surface-variant">
        {texto}
      </span>
    </span>
  );
}
