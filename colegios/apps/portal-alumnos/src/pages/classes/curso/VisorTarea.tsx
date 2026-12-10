import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { EstadoCarga } from "@kooaly/api";
import LectorEntrega from "../../../components/curso/LectorEntrega";
import { TareaEsqueleto } from "../../../components/esqueletos/Curso";
import { conDetalle, useActividadDetalle } from "../../../datos/curso";
import { useContextoCurso } from "./ContextoCurso";
import PiezaNoDisponible from "./PiezaNoDisponible";

/**
 * Una tarea, en `/clases/:asignacionId/tarea/:actividadId`.
 *
 * El esquema ya dice cómo se llama, cuándo cierra y en qué estado está; la
 * consigna y los criterios se piden aquí, al abrirla. Lo que el alumno ya
 * entregó lo pide el propio lector.
 */
export default function VisorTarea() {
  const { actividadId = "" } = useParams();
  return <Tarea key={actividadId} actividadId={actividadId} />;
}

function Tarea({ actividadId }: { actividadId: string }) {
  const { curso, asignacionId, cargandoEsquema } = useContextoCurso();

  const entrega = useMemo(
    () =>
      curso.plan.flatMap((i) => (i.tipo === "entrega" ? [i.entrega] : [])).find(
        (e) => e.id === actividadId,
      ),
    [curso.plan, actividadId],
  );

  const detalle = useActividadDetalle(entrega ? actividadId : null, asignacionId);

  /* Completa la tarjeta del temario con la consigna que llegó. Memoizado: el
     lector reinicia su formulario si le cambia la entrega de identidad. */
  const completa = useMemo(
    () => (entrega && detalle.datos ? conDetalle(entrega, detalle.datos) : null),
    [entrega, detalle.datos],
  );

  if (!entrega) {
    return cargandoEsquema ? (
      <TareaEsqueleto />
    ) : (
      <PiezaNoDisponible asignacionId={asignacionId} que="la tarea" />
    );
  }

  if (detalle.error && !completa) {
    return (
      <div className="p-4">
        <EstadoCarga
          cargando={false}
          error={detalle.error}
          recargar={detalle.recargar}
          que="la tarea"
        />
      </div>
    );
  }

  return completa ? <LectorEntrega entrega={completa} /> : <TareaEsqueleto />;
}
