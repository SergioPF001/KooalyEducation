import { useMemo } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { mensajeAmable } from '@/api/errores';
import { LectorActividad, LectorEsqueleto } from '@/componentes/docente/Lectores';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/docente/MarcoClase';
import { actividadEnPlan, useClase } from '@/datos/docente/ContextoClase';
import { useCuestionarioDe } from '@/datos/docente/material/datos';
import { aCamposDeEvaluacion } from '@/datos/docente/material/plan';
import { rutaEditor, rutaRevision } from '@/datos/docente/rutas';

/** Una tarea o evaluación (`LectorActividad`): sus datos, la consigna y cómo van las entregas. */
export default function VerActividad() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { plan, material, asignacionId } = useClase();
  const hallada = actividadEnPlan(plan, actividadId);
  const esEvaluacion = hallada?.actividad.tipo === 'evaluacion';
  const examen = useCuestionarioDe(esEvaluacion ? actividadId : null, asignacionId);

  /* Los intentos y el tiempo de una evaluación son de su cuestionario. */
  const actividad = useMemo(() => {
    if (!hallada) return null;
    if (!examen.cuestionario) return hallada.actividad;
    const campos = aCamposDeEvaluacion(examen.cuestionario);
    return {
      ...hallada.actividad,
      intentos: campos.intentos ?? hallada.actividad.intentos,
      tiempoLimite: campos.limiteMinutos ?? undefined,
      preguntas: campos.preguntas,
    };
  }, [hallada, examen.cuestionario]);

  const cambiarEstado = (publicado: boolean) =>
    void material
      .publicarActividad(actividadId, publicado)
      .catch((error: unknown) => Alert.alert('No se pudo cambiar la visibilidad', mensajeAmable(error)));

  return (
    <MarcoPieza>
      {hallada && actividad ? (
        <LectorActividad
          key={actividad.id}
          actividad={actividad}
          bimestre={hallada.bimestre}
          alCalificar={() => router.push(rutaRevision(asignacionId, actividadId, esEvaluacion))}
          alEditar={() => router.push(rutaEditor(asignacionId, { modo: 'editar', tipo: 'actividad', id: actividadId }))}
          alCambiarEstado={cambiarEstado}
        />
      ) : material.cargando ? (
        <LectorEsqueleto />
      ) : (
        <PiezaNoDisponible que="la actividad" />
      )}
    </MarcoPieza>
  );
}
