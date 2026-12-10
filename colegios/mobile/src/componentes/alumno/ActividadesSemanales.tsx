import { ListaActividadesSemanales } from '@/componentes/portal/ListaActividadesSemanales';
import { useRefrescoVisible } from '@/componentes/ui/Esqueleto';
import { partirVencimiento, sigueEnPanelSemanal, type ActividadEstado } from '@/datos/alumno/actividades';
import { useActividades } from '@/datos/alumno';
import { useTema } from '@/tema/tema';

const ESTADOS_SEMANALES = new Set<ActividadEstado>(['Pendiente', 'Por vencer', 'Programado', 'Sin entregar']);

export function ActividadesSemanales() {
  const { c } = useTema();
  const { actividades, cargando, refrescando, error, recargar } = useActividades();
  const releyendo = useRefrescoVisible(refrescando);
  const semanales = actividades.filter(a => ESTADOS_SEMANALES.has(a.estado) && sigueEnPanelSemanal(a));
  return (
    <ListaActividadesSemanales
      portal="alumno"
      todas="/alumno/tareas"
      cargando={(cargando && semanales.length === 0) || releyendo}
      refrescando={refrescando}
      error={error}
      alRecargar={recargar}
      actividades={semanales.map(a => {
        const { dia, mes, hora } = partirVencimiento(a.vence);
        const texto = a.estado === 'Por vencer' ? 'Pendiente' : a.estado;
        const tono =
          texto === 'Sin entregar'
            ? { fondo: c.errorContainer, color: c.onErrorContainer }
            : { fondo: c.surfaceContainer, color: c.onSurfaceVariant };
        return {
          id: a.id,
          titulo: a.titulo,
          curso: a.curso,
          tipo: a.tipo,
          fecha: `${dia} ${mes} · ${hora}`,
          ruta: a.ruta,
          estado: { texto, ...tono },
        };
      })}
    />
  );
}
