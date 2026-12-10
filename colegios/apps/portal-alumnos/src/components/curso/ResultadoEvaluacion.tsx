import { useState } from "react";
import {
  Hourglass,
  CircleCheck,
  CircleX,
  ArrowRight,
  BookOpen,
  Clock3,
  ListChecks,
} from "lucide-react";
import ModalRevision from "./ModalRevision";
import type { ResultadoQuiz } from "../../data/curso-detalle";
import IndicadorNota from "./IndicadorNota";

/**
 * Cierre de una evaluación, en sus dos momentos.
 *
 * Sin `resultado` la evaluación se acaba de enviar y está en calificación: no
 * hay puntaje que mostrar todavía. Con `resultado` ya la corrigieron y
 * aparecen la nota, los aciertos y los errores.
 *
 * Es el mismo diseño en los dos casos a propósito: lo que cambia es el dato,
 * no la página, así que el alumno reconoce dónde está al volver.
 */
export default function ResultadoEvaluacion({
  titulo,
  resultado,
  nota,
  respondidas,
  total,
  duracionSegundos,
  onReintentar,
  onRevisar,
  onTeoria,
}: {
  titulo: string;
  resultado?: ResultadoQuiz;
  /** Nota vigesimal del docente; existe cuando la entrega ya fue corregida. */
  nota?: number;
  /** Cuántas contestó; solo se usa mientras está en calificación. */
  respondidas?: number;
  total?: number;
  duracionSegundos?: number;
  onReintentar?: () => void;
  onRevisar?: () => void;
  onTeoria?: () => void;
}) {
  const [revisionAbierta, setRevisionAbierta] = useState(false);

  const calificada = !!resultado || typeof nota === "number";
  const aprobada = resultado?.aprobada ?? (typeof nota === "number" && nota >= 11);

  /* Calificada, «revisar» abre la revisión de conceptos acá mismo: el detalle
     de lo que se falló ya viene con el resultado. Sin calificar, la acción es
     del que llama —volver al cuestionario—. */
  const hayRevision = calificada && (resultado?.revision.length ?? 0) > 0;
  const revisar = hayRevision ? () => setRevisionAbierta(true) : onRevisar;

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-[576px] flex-col items-center gap-2 text-center">
        {/* Sello del estado */}
        <span
          className={`flex h-[68px] w-[68px] items-center justify-center rounded-full ${
            !calificada
              ? "bg-primary-container"
              : aprobada
                ? "bg-success-container"
                : "bg-error-container"
          }`}
        >
          {!calificada ? (
            <Hourglass size={28} strokeWidth={1.75} className="text-primary" />
          ) : aprobada ? (
            <CircleCheck
              size={28}
              strokeWidth={1.75}
              className="text-success"
            />
          ) : (
            <CircleX size={28} strokeWidth={1.75} className="text-error" />
          )}
        </span>

        <h2 className="pt-3 text-[30px] font-normal leading-10 text-on-surface">
          {calificada
            ? aprobada
              ? `¡Ya aprobaste ${titulo}!`
              : `Tu ${titulo} ya fue calificada`
            : `¡Ya rendiste ${titulo}!`}
        </h2>

        <p className="text-sm font-normal leading-5 text-on-surface-variant">
          {calificada
            ? aprobada
              ? "Tu esfuerzo dio resultado. Ya puedes continuar con la siguiente actividad."
              : "Revisa tu resultado y sigue practicando para mejorar en el próximo intento."
            : "Espera a que tu profesor te califique. Cuando lo haga, podrás ver tu nota aquí."}
        </p>

        {/* Detalle */}
        <div className="mt-8 flex w-full flex-col items-center gap-6 rounded-2xl border border-outline-variant p-6 sm:flex-row sm:items-stretch">
          <div className="flex shrink-0 items-center justify-center sm:pr-6">
            {calificada && typeof nota === "number" ? (
              <IndicadorNota nota={nota} grande />
            ) : (
              <Anillo porcentaje={resultado?.porcentaje} aprobada={aprobada} calificada={calificada} />
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-start gap-3 text-left sm:border-l sm:border-outline-variant sm:pl-6">
            <h3 className="text-base font-semibold leading-6 text-on-surface">
              {calificada ? "Resultados" : "En calificación"}
            </h3>

            {resultado ? (
              <>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-2 text-sm font-normal leading-5 text-on-surface">
                    <CircleCheck
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-success"
                    />
                    {resultado.correctas} correctas
                  </span>
                  <span className="flex items-center gap-2 text-sm font-normal leading-5 text-on-surface">
                    <CircleX
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-error"
                    />
                    {resultado.incorrectas} incorrectas
                  </span>
                </div>

                <p className="text-[13px] font-normal leading-5 text-on-surface-variant">
                  {aprobada
                    ? "¡Aprobaste! Ya podés seguir con la próxima unidad."
                    : "No llegaste al puntaje necesario para aprobar. ¡Pero podés seguir intentando!"}
                </p>
              </>
            ) : calificada ? (
              <p className="text-[13px] font-normal leading-5 text-on-surface-variant">
                {aprobada
                  ? "Superaste la nota mínima de 11. Sigue avanzando con el curso."
                  : "La nota mínima para aprobar es 11. Puedes repasar el contenido antes de intentarlo otra vez."}
              </p>
            ) : (
              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                <DatoDelIntento
                  Icono={Clock3}
                  rotulo="Tiempo empleado"
                  valor={formatearDuracion(duracionSegundos)}
                />
                <DatoDelIntento
                  Icono={ListChecks}
                  rotulo="Preguntas respondidas"
                  valor={
                    typeof respondidas === "number" && typeof total === "number"
                      ? `${respondidas} de ${total}`
                      : "—"
                  }
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {onReintentar && (
                <button
                  type="button"
                  onClick={onReintentar}
                  className="flex h-9 items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Volver a rendirla
                  <ArrowRight
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0"
                  />
                </button>
              )}

              {revisar && (
                <button
                  type="button"
                  onClick={revisar}
                  className="h-9 rounded-[7px] border border-outline-variant bg-surface px-4 text-sm font-semibold leading-5 text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {calificada
                    ? "Revisar incorrectas"
                    : "Revisar mis respuestas"}
                </button>
              )}

              {onTeoria && (
                <button
                  type="button"
                  onClick={onTeoria}
                  className="flex h-9 items-center gap-2 rounded-[7px] px-2 text-sm font-normal leading-5 text-on-surface outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <BookOpen
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0 text-on-surface-variant"
                  />
                  Ir a la teoría
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {resultado && (
        <ModalRevision
          abierto={revisionAbierta}
          items={resultado.revision}
          onCerrar={() => setRevisionAbierta(false)}
        />
      )}
    </div>
  );
}

/**
 * Anillo de aciertos. Sin calificar no hay porcentaje que dibujar, así que
 * muestra un cuarto de vuelta en azul con el reloj de arena: señala que hay
 * algo en curso sin insinuar un resultado.
 */
function Anillo({
  porcentaje,
  aprobada,
  calificada,
}: {
  porcentaje?: number;
  aprobada: boolean;
  calificada: boolean;
}) {
  const radio = 58;
  const circunferencia = 2 * Math.PI * radio;
  const avance = calificada
    ? (porcentaje ?? 0) / 100
    : 0.25;

  const trazo = !calificada
    ? "stroke-action"
    : aprobada
      ? "stroke-success"
      : "stroke-error";

  return (
    <div className="relative flex h-[132px] w-[132px] items-center justify-center">
      <svg
        viewBox="0 0 132 132"
        className="h-[132px] w-[132px] -rotate-90"
        aria-hidden
      >
        <circle
          cx="66"
          cy="66"
          r={radio}
          fill="none"
          strokeWidth="9"
          className="stroke-surface-container"
        />
        <circle
          cx="66"
          cy="66"
          r={radio}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          className={`${trazo} transition-[stroke-dashoffset] duration-700`}
          strokeDasharray={circunferencia}
          strokeDashoffset={circunferencia * (1 - avance)}
        />
      </svg>

      <span className="absolute flex flex-col items-center">
        {calificada ? (
          <>
            <span className="text-2xl font-semibold leading-8 text-on-surface">
              {porcentaje}%
            </span>
            <span className="text-sm font-normal leading-5 text-on-surface-variant">
              de aciertos
            </span>
          </>
        ) : (
          <>
            <Hourglass size={24} strokeWidth={1.75} className="text-primary" />
            <span className="pt-1 text-xs font-medium leading-4 text-on-surface-variant">
              En revisión
            </span>
          </>
        )}
      </span>
    </div>
  );
}

function DatoDelIntento({
  Icono,
  rotulo,
  valor,
}: {
  Icono: typeof Clock3;
  rotulo: string;
  valor: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-container-low px-3 py-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
        <Icono size={17} strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-medium leading-4 text-on-surface-variant">
          {rotulo}
        </span>
        <span className="block text-sm font-semibold leading-5 text-on-surface">
          {valor}
        </span>
      </span>
    </div>
  );
}

function formatearDuracion(segundos?: number): string {
  if (segundos === undefined) return "—";
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  if (minutos === 0) return `${resto} s`;
  return `${minutos} min ${String(resto).padStart(2, "0")} s`;
}
