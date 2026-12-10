import { createContext, use, type ReactNode } from 'react';
import { useCursoDetalle } from './curso';

/**
 * Lo que la página del curso reparte a la pieza que se abre (`ContextoCurso`
 * de la web): el esquema se pide una vez y cada visor lo lee de aquí, así
 * pasar de una lección a otra no vuelve a pedir el temario.
 */
export type EstadoCurso = ReturnType<typeof useCursoDetalle> & { asignacionId: string };

const Contexto = createContext<EstadoCurso | null>(null);

export function ProveedorCurso({ asignacionId, children }: { asignacionId: string; children: ReactNode }) {
  const estado = useCursoDetalle(asignacionId);
  return <Contexto value={{ ...estado, asignacionId }}>{children}</Contexto>;
}

export function useContextoCurso(): EstadoCurso {
  const estado = use(Contexto);
  if (!estado) throw new Error('useContextoCurso necesita <ProveedorCurso> por encima');
  return estado;
}
