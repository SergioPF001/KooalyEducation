import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LectorEvaluacion from "../../../components/curso/LectorEvaluacion";
import { EvaluacionEsqueleto } from "../../../components/esqueletos/Curso";
import { rutaQuiz } from "../../../data/cursos";
import { useContextoCurso } from "./ContextoCurso";
import PiezaNoDisponible from "./PiezaNoDisponible";

/**
 * Una evaluación, en `/clases/:asignacionId/evaluacion/:actividadId`.
 *
 * Es la portada: no hay nada que leer hasta rendirla, así que todo lo que
 * enseña sale del esquema y no pide detalle. Las preguntas se piden recién al
 * empezar, en su propia pantalla (`rutaQuiz`).
 */
export default function VisorEvaluacion() {
  const { actividadId = "" } = useParams();
  const { curso, asignacionId, cargandoEsquema } = useContextoCurso();
  const navegar = useNavigate();

  const evaluacion = useMemo(
    () =>
      curso.plan
        .flatMap((i) => (i.tipo === "evaluacion" ? [i.evaluacion] : []))
        .find((e) => e.id === actividadId),
    [curso.plan, actividadId],
  );

  if (!evaluacion) {
    return cargandoEsquema ? (
      <EvaluacionEsqueleto />
    ) : (
      <PiezaNoDisponible asignacionId={asignacionId} que="la evaluación" />
    );
  }

  return (
    <LectorEvaluacion
      key={evaluacion.id}
      evaluacion={evaluacion}
      onComenzar={() => navegar(rutaQuiz(asignacionId, evaluacion.id))}
    />
  );
}
