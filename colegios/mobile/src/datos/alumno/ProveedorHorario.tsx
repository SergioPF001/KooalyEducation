import type { ReactNode } from 'react';
import { ContextoHorario, useHorarioRemoto } from './index';

/**
 * Pide el horario y los cursos del alumno una sola vez y los reparte: el
 * inicio, el horario, las tareas y la barra superior los necesitan a la vez.
 */
export function ProveedorHorario({ children }: { children: ReactNode }) {
  const estado = useHorarioRemoto();
  return <ContextoHorario value={estado}>{children}</ContextoHorario>;
}
