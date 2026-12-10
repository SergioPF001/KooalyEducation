import type { Href } from 'expo-router';
import type { TipoItem } from '@/datos/alumno/rutas';

/**
 * Las direcciones del curso visto por la familia. Son las mismas piezas que
 * abre el alumno, pero de consulta: tarea y evaluación comparten lector,
 * porque el apoderado no entrega ni rinde, solo ve en qué quedó su hijo.
 */
export const rutaCursoHijo = (asignacionId: string): Href => ({
  pathname: '/apoderado/curso/[asignacionId]',
  params: { asignacionId },
});

export function rutaItemHijo(asignacionId: string, tipo: TipoItem, itemId: string): Href {
  switch (tipo) {
    case 'leccion':
      return {
        pathname: '/apoderado/curso/[asignacionId]/leccion/[leccionId]',
        params: { asignacionId, leccionId: itemId },
      };
    case 'tarea':
    case 'evaluacion':
      return {
        pathname: '/apoderado/curso/[asignacionId]/actividad/[actividadId]',
        params: { asignacionId, actividadId: itemId },
      };
    case 'anuncio':
      return {
        pathname: '/apoderado/curso/[asignacionId]/anuncio/[anuncioId]',
        params: { asignacionId, anuncioId: itemId },
      };
  }
}
