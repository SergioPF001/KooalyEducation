import type { Href } from 'expo-router';

/**
 * Las direcciones de una clase del docente, hermanas de `rutaCurso` de la
 * web: todo lleva identificadores. La clase es su asignación y cada pieza
 * del temario, la suya.
 */
export type TipoPieza = 'contenido' | 'actividad' | 'anuncio';

export const rutaClase = (asignacionId: string): Href => ({
  pathname: '/docente/clase/[asignacionId]',
  params: { asignacionId },
});

export function rutaPieza(asignacionId: string, tipo: TipoPieza, id: string): Href {
  switch (tipo) {
    case 'contenido':
      return {
        pathname: '/docente/clase/[asignacionId]/contenido/[contenidoId]',
        params: { asignacionId, contenidoId: id },
      };
    case 'actividad':
      return {
        pathname: '/docente/clase/[asignacionId]/actividad/[actividadId]',
        params: { asignacionId, actividadId: id },
      };
    case 'anuncio':
      return {
        pathname: '/docente/clase/[asignacionId]/anuncio/[anuncioId]',
        params: { asignacionId, anuncioId: id },
      };
  }
}

/** Corregir una actividad es abrir su revisión: la de tarea o la de evaluación. */
export const rutaRevision = (asignacionId: string, actividadId: string, evaluacion: boolean): Href => ({
  pathname: evaluacion
    ? '/docente/clase/[asignacionId]/evaluacion/[actividadId]'
    : '/docente/clase/[asignacionId]/tarea/[actividadId]',
  params: { asignacionId, actividadId },
});

/**
 * El formulario del material, encima de lo que se esté viendo: edita una
 * pieza que ya existe o da de alta una nueva dentro de un bimestre.
 */
export type DestinoEditor =
  | { modo: 'editar'; tipo: TipoPieza; id: string }
  | { modo: 'nuevo'; bimestreId: string; tipoNuevo: 'Clase' | 'Anuncio' };

export const rutaEditor = (asignacionId: string, destino: DestinoEditor): Href => ({
  pathname: '/docente/clase/[asignacionId]/editar',
  params:
    destino.modo === 'editar'
      ? { asignacionId, modo: 'editar', tipo: destino.tipo, id: destino.id }
      : { asignacionId, modo: 'nuevo', bimestreId: destino.bimestreId, tipoNuevo: destino.tipoNuevo },
});
