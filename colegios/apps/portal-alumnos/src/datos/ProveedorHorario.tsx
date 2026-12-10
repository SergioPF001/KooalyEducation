import type { ReactNode } from 'react'
import { ContextoHorario } from './contexto-horario'
import { useHorarioRemoto } from './index'

/**
 * Pide el horario y los cursos del alumno una sola vez y los reparte.
 *
 * Va dentro de la puerta de sesión: antes de que haya sesión no hay nada que
 * pedir, y montarlo fuera produciría un 401 en cada carga.
 */
export function ProveedorHorario({ children }: { children: ReactNode }) {
  const estado = useHorarioRemoto()
  return <ContextoHorario value={estado}>{children}</ContextoHorario>
}
