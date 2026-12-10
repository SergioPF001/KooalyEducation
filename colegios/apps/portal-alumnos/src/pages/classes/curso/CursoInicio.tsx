import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { EstadoVacio } from "@kooaly/api";
import { LectorEsqueleto } from "../../../components/esqueletos/Curso";
import { useContextoCurso } from "./ContextoCurso";
import { piezaInicial, recorridoDe, rutaDePieza } from "./plan";

/**
 * `/clases/:asignacionId`: la puerta del curso.
 *
 * No pinta nada propio: decide a qué pieza entrar y redirige a su dirección,
 * que es la que queda en el historial. Entra en la lección donde el alumno
 * quedó —o la primera—, y solo esa se pide; el resto del curso espera a que
 * se abra.
 *
 * Acepta `?item=<id>` de los enlaces anteriores, que apuntaban a una tarea o
 * evaluación sin decir de cuál de las dos clases se trataba.
 */
export default function CursoInicio() {
  const { curso, asignacionId, cargandoEsquema } = useContextoCurso();
  const [parametros] = useSearchParams();
  const pedido = parametros.get("item");

  const destino = useMemo(() => {
    if (cargandoEsquema && curso.plan.length === 0) return null;
    const pedida = pedido
      ? recorridoDe(curso.plan).find((p) => p.id === pedido)
      : undefined;
    return pedida ?? piezaInicial(curso.plan);
  }, [cargandoEsquema, curso.plan, pedido]);

  if (destino) {
    return <Navigate to={rutaDePieza(asignacionId, destino)} replace />;
  }

  if (cargandoEsquema) return <LectorEsqueleto />;

  return (
    <EstadoVacio
      titulo="Este curso todavía no tiene material"
      descripcion="Cuando el docente publique lecciones o tareas, las verás acá."
    />
  );
}
