import { recurso } from "@kooaly/api"
import { ArrowRight } from "lucide-react";
import type { Evaluacion } from "../../data/curso-detalle";
import ResultadoEvaluacion from "./ResultadoEvaluacion";
import IndicadorNota from "./IndicadorNota";

/**
 * Portada de una evaluación. No hay nada que leer: la unidad se resuelve
 * rindiendo el quiz, así que la vista es una invitación centrada a empezarlo.
 *
 * El botón todavía no lleva a ningún lado; cuando exista el flujo del quiz,
 * es acá donde se engancha.
 */
export default function LectorEvaluacion({
  evaluacion,
  onComenzar,
}: {
  evaluacion: Evaluacion;
  onComenzar?: () => void;
}) {
  const aprobada = evaluacion.estado === "Aprobada";
  const rendida = evaluacion.estado === "Rendida";
  const cerrada = evaluacion.estado === "No habilitada";
  const puedeReintentar =
    evaluacion.disponible &&
    evaluacion.intentosMax > 1 &&
    evaluacion.intentosUsados < evaluacion.intentosMax;

  // Calificada: en vez de la portada se muestra el cierre con la corrección.
  if (evaluacion.resultado) {
    return (
      <ResultadoEvaluacion
        titulo="la evaluación"
        resultado={evaluacion.resultado}
        nota={evaluacion.nota ?? undefined}
        onReintentar={puedeReintentar ? onComenzar : undefined}
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 py-10 text-center">
      <p className="max-w-[640px] text-sm font-normal leading-5 text-on-surface-variant">
        {evaluacion.tituloLargo}
      </p>

      <h2 className="max-w-[640px] text-2xl font-bold leading-9 text-on-surface">
        {aprobada
          ? "Ya aprobaste esta evaluación"
          : rendida
            ? "Ya rendiste esta evaluación"
          : "Pon a prueba tus conocimientos"}
      </h2>

      {/* Ilustración decorativa: no aporta información, por eso va sin texto
          alternativo y oculta al lector de pantalla.

          El dibujo es monocromo, así que en vez de traer su color propio se
          recolorea con filtros: `brightness(0)` lo lleva a negro y el `invert`
          lo levanta al gris oscuro en tema claro y al blanco en el oscuro. */}
      <img
        src={recurso('/ilustraciones/evaluacion.svg')}
        alt=""
        aria-hidden
        width={423}
        height={334}
        loading="lazy"
        className="my-2 h-auto w-full max-w-[423px] select-none [filter:brightness(0)_invert(0.27)] dark:[filter:brightness(0)_invert(1)]"
      />

      <p className="max-w-[420px] text-base font-normal leading-7 text-on-surface-variant">
        {cerrada
          ? evaluacion.detalle
          : aprobada
            ? evaluacion.detalle + ". Podés repasarla cuando quieras."
            : rendida
              ? "Espera a que tu profesor la califique. Cuando lo haga, vas a ver tu nota acá."
            : "Completa el quiz para poder continuar con la próxima unidad."}
      </p>

      {aprobada && evaluacion.nota !== null && evaluacion.nota !== undefined && (
        <div className="px-2 py-2">
          <IndicadorNota nota={evaluacion.nota} grande />
        </div>
      )}

      {(!aprobada && !rendida) || puedeReintentar ? (
        <button
          type="button"
          onClick={onComenzar}
          disabled={cerrada}
          className="flex h-9 items-center justify-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {aprobada || rendida ? "Volver a rendirla" : "Comenzar ahora"}
          <ArrowRight size={16} strokeWidth={2} className="shrink-0" />
        </button>
      ) : null}
    </div>
  );
}
