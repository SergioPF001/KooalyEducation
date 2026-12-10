import { useMemo } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LectorEvaluacion } from '@/componentes/curso/Evaluacion';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/curso/Marco';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { parrafosDeConsigna, useActividadDetalle } from '@/datos/alumno/curso';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { rutaQuiz } from '@/datos/alumno/rutas';

/** Una evaluación (`VisorEvaluacion`): la portada; se rinde en su pantalla. */
export default function VisorEvaluacion() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { curso, asignacionId, cargando } = useContextoCurso();
  const evaluacion = useMemo(
    () => curso.plan.flatMap((i) => (i.tipo === 'evaluacion' ? [i.evaluacion] : [])).find((e) => e.id === actividadId),
    [curso.plan, actividadId],
  );

  const detalle = useActividadDetalle(evaluacion?.id ?? null, asignacionId);

  return (
    <MarcoPieza pieza={{ tipo: 'evaluacion', id: actividadId }}>
      {detalle.error && <EstadoCarga cargando={false} error={detalle.error} recargar={detalle.recargar} que="la evaluación" />}
      {!evaluacion ? (
        cargando ? (
          <ZonaEsqueleto que="la evaluación">
            <View style={{ alignItems: 'center', gap: 16, padding: 32 }}>
              <Esqueleto ancho="70%" alto={24} />
              <Esqueleto ancho={132} alto={132} radio={66} />
              <Esqueleto ancho={160} alto={40} radio={7} />
            </View>
          </ZonaEsqueleto>
        ) : (
          <PiezaNoDisponible que="la evaluación" />
        )
      ) : (
        <LectorEvaluacion key={evaluacion.id} descripcion={parrafosDeConsigna(detalle.datos?.consigna)} evaluacion={evaluacion} alComenzar={() => router.push(rutaQuiz(asignacionId, evaluacion.id))} />
      )}
    </MarcoPieza>
  );
}
