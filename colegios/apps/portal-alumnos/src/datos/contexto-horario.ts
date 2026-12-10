import { createContext, use } from 'react'
import type { useHorarioRemoto } from './index'

/** Lo que el portal sabe del horario y de los cursos del alumno, ya resuelto. */
export type EstadoHorario = ReturnType<typeof useHorarioRemoto>

export const ContextoHorario = createContext<EstadoHorario | null>(null)

/**
 * El horario y los cursos del alumno.
 *
 * Los lee del proveedor del portal en vez de pedirlos: el rail lateral, la
 * barra superior, el carrusel y la propia página los necesitan a la vez, y
 * cada uno pidiéndolos por su cuenta eran cinco viajes para lo mismo en cada
 * pantalla. Ahora se piden una vez, al entrar.
 */
export function useHorario(): EstadoHorario {
  const estado = use(ContextoHorario)
  if (!estado) {
    throw new Error('useHorario necesita estar dentro de <ProveedorHorario>')
  }
  return estado
}
