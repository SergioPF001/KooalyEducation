import { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/endpoints';
import { MarcoPiezaHijo, PiezaNoDisponibleHijo, SeguimientoActividad } from '@/componentes/apoderado/Curso';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { useConsulta } from '@/consultas/useConsulta';
import { useActividadDetalle } from '@/datos/alumno/curso';
import { useAhora } from '@/datos/apoderado';
import { useCursoHijo } from '@/datos/apoderado/curso';

/**
 * Una tarea o evaluación del hijo: la actividad con su consigna y, al lado,
 * su entrega —la del hijo elegido, en modalidad de consulta—.
 */
export default function ActividadHijo() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { curso } = useCursoHijo();
  const tipo = useMemo(
    () => (curso.plan.some((i) => i.tipo === 'evaluacion' && i.evaluacion.id === actividadId) ? 'evaluacion' : 'tarea'),
    [curso.plan, actividadId],
  );
  return (
    <MarcoPiezaHijo pieza={{ tipo, id: actividadId }}>
      <Actividad key={actividadId} actividadId={actividadId} />
    </MarcoPiezaHijo>
  );
}

function Actividad({ actividadId }: { actividadId: string }) {
  const ahora = useAhora();
  const { curso, asignacionId, hijo, cargando } = useCursoHijo();
  const enPlan = curso.plan.some(
    (i) => (i.tipo === 'entrega' && i.entrega.id === actividadId) || (i.tipo === 'evaluacion' && i.evaluacion.id === actividadId),
  );
  const detalle = useActividadDetalle(enPlan ? actividadId : null, asignacionId);
  const hijoId = hijo?.id ?? null;
  const entrega = useConsulta(
    (senal) => (enPlan && hijoId ? api.entregaDeAlumno(actividadId, hijoId, senal) : Promise.resolve(null)),
    [enPlan, actividadId, hijoId],
    { temas: ['entregas', 'calificacion'] },
  );

  if (!enPlan) return cargando ? <Esqueletos /> : <PiezaNoDisponibleHijo que="la actividad" />;

  /* Sin la entrega no se puede decir en qué quedó: un fallo suyo también se avisa. */
  const error = detalle.error ?? entrega.error;
  if (error && (!detalle.datos || entrega.error)) {
    return (
      <View style={{ padding: 16 }}>
        <EstadoCarga
          cargando={false}
          error={error}
          recargar={() => {
            detalle.recargar();
            entrega.recargar();
          }}
          que="la actividad"
        />
      </View>
    );
  }
  if (!detalle.datos || entrega.cargando) return <Esqueletos />;

  return (
    <SeguimientoActividad
      actividad={detalle.datos}
      entrega={entrega.datos ?? null}
      nombreHijo={hijo?.nombre ?? 'El estudiante'}
      ahora={ahora}
    />
  );
}

function Esqueletos() {
  return (
    <ZonaEsqueleto que="la actividad">
      <View style={{ padding: 16, gap: 12 }}>
        <Esqueleto ancho={90} alto={20} radio={10} />
        <Esqueleto ancho="70%" alto={28} />
        <Esqueleto ancho="100%" alto={140} radio={20} />
        <LineasEsqueleto lineas={4} />
      </View>
    </ZonaEsqueleto>
  );
}
