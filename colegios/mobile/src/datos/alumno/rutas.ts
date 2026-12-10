import type { Href } from 'expo-router';

/**
 * Las direcciones del curso, como `data/cursos.ts` de la web: todo lleva
 * identificadores, no nombres. El curso es su asignación y cada pieza suya,
 * la suya, así un aviso o una tarea abren justo lo que nombran.
 */
export type TipoItem = 'leccion' | 'tarea' | 'evaluacion' | 'anuncio';

export const rutaCurso = (asignacionId: string): Href => ({
  pathname: '/alumno/curso/[asignacionId]',
  params: { asignacionId },
});

export function rutaItem(asignacionId: string, tipo: TipoItem, itemId: string): Href {
  switch (tipo) {
    case 'leccion':
      return {
        pathname: '/alumno/curso/[asignacionId]/leccion/[leccionId]',
        params: { asignacionId, leccionId: itemId },
      };
    case 'tarea':
      return {
        pathname: '/alumno/curso/[asignacionId]/tarea/[actividadId]',
        params: { asignacionId, actividadId: itemId },
      };
    case 'evaluacion':
      return {
        pathname: '/alumno/curso/[asignacionId]/evaluacion/[actividadId]',
        params: { asignacionId, actividadId: itemId },
      };
    case 'anuncio':
      return {
        pathname: '/alumno/curso/[asignacionId]/anuncio/[anuncioId]',
        params: { asignacionId, anuncioId: itemId },
      };
  }
}

/** Rendir una evaluación: pantalla aparte, sin el temario. */
export const rutaQuiz = (asignacionId: string, actividadId: string): Href => ({
  pathname: '/alumno/curso/[asignacionId]/quiz/[actividadId]',
  params: { asignacionId, actividadId },
});
