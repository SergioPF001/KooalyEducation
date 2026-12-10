import { ListaActividadesSemanales } from '@/componentes/portal/ListaActividadesSemanales';
import { useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { useActividadesDocente } from '@/datos/docente';
import { partirVencimiento, type Actividad } from '@/datos/docente/actividades';
import { rutaPieza, rutaRevision } from '@/datos/docente/rutas';
import { useTema } from '@/tema/tema';

const requiereCalificacion = (a: Actividad) =>
  a.estado === 'Por calificar' && (a.tipo === 'Tarea calificada' || a.tipo === 'Evaluación');
const destinoActividadSemanal = (a: Actividad) =>
  requiereCalificacion(a)
    ? rutaRevision(a.asignacionId, a.id, a.tipo === 'Evaluación')
    : rutaPieza(a.asignacionId, 'actividad', a.id);

export function ActividadesSemanalesDocente() {
  const { c } = useTema();
  const { actividades, cargando, refrescando, error, recargar } = useActividadesDocente();
  const releyendo = useRefrescoVisible(refrescando);
  return (
    <ListaActividadesSemanales
      portal="docente"
      todas="/docente/tareas"
      cargando={(cargando && actividades.length === 0) || releyendo}
      refrescando={refrescando}
      error={error}
      alRecargar={recargar}
      actividades={actividades.map(a => {
        const { dia, mes, hora } = partirVencimiento(a.vence);
        const tono = requiereCalificacion(a)
          ? { fondo: c.errorContainer, color: c.onErrorContainer }
          : a.estado === 'Calificado'
            ? { fondo: c.successContainer, color: c.onSuccessContainer }
            : { fondo: c.surfaceContainer, color: c.onSurfaceVariant };
        return {
          id: a.id,
          titulo: a.titulo,
          curso: a.curso,
          tipo: a.tipo,
          fecha: `${dia} ${mes} · ${hora}`,
          ruta: destinoActividadSemanal(a),
          estado: { texto: a.estado, ...tono },
        };
      })}
    />
  );
}
