import { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { LectorEntrega } from '@/componentes/curso/LectorEntrega';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/curso/Marco';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { conDetalle, useActividadDetalle } from '@/datos/alumno/curso';

/**
 * Una tarea (`VisorTarea`): el esquema dice cómo se llama, cuándo cierra y en
 * qué estado está; la consigna y los criterios se piden aquí, al abrirla.
 */
export default function VisorTarea() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  return (
    <MarcoPieza pieza={{ tipo: 'tarea', id: actividadId }}>
      <Tarea key={actividadId} actividadId={actividadId} />
    </MarcoPieza>
  );
}

function Tarea({ actividadId }: { actividadId: string }) {
  const { curso, asignacionId, cargando } = useContextoCurso();
  const entrega = useMemo(
    () => curso.plan.flatMap((i) => (i.tipo === 'entrega' ? [i.entrega] : [])).find((e) => e.id === actividadId),
    [curso.plan, actividadId],
  );
  const detalle = useActividadDetalle(entrega ? actividadId : null, asignacionId);
  const completa = useMemo(
    () => (entrega && detalle.datos ? conDetalle(entrega, detalle.datos) : null),
    [entrega, detalle.datos],
  );

  if (!entrega) return cargando ? <TareaEsqueleto /> : <PiezaNoDisponible que="la tarea" />;
  if (detalle.error && !completa) {
    return (
      <View style={{ padding: 16 }}>
        <EstadoCarga cargando={false} error={detalle.error} recargar={detalle.recargar} que="la tarea" />
      </View>
    );
  }
  return completa ? <LectorEntrega entrega={completa} /> : <TareaEsqueleto />;
}

function TareaEsqueleto() {
  return (
    <ZonaEsqueleto que="la tarea">
      <View style={{ padding: 16, gap: 16 }}>
        <Esqueleto ancho="70%" alto={28} />
        <Esqueleto ancho={180} alto={32} radio={7} />
        <Esqueleto ancho="100%" alto={220} radio={20} />
        <LineasEsqueleto lineas={4} />
      </View>
    </ZonaEsqueleto>
  );
}
