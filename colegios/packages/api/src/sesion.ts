import { createContext, use } from 'react'
import type { UsuarioSesion } from './cliente'
import type { ResultadoInicioSesion } from './cliente'

/** Lo que el actor puede hacer, ya resuelto al iniciar sesión. */
export interface Actor {
  usuarioId: string
  roles: string[]
  permisos: string[]
  alumnoId: string | null
  docenteId: string | null
  apoderadoId: string | null
}

export interface EstadoSesion {
  /** `null` mientras se comprueba si hay cookie de refresco válida. */
  usuario: UsuarioSesion | null
  actor: Actor | null
  comprobando: boolean
  /** Devuelve el usuario: sus roles deciden a qué portal va. */
  entrar: (email: string, contrasena: string) => Promise<ResultadoInicioSesion>
  verificarMfa: (desafioId: string, codigo: string) => Promise<UsuarioSesion>
  salir: () => Promise<void>
  /** ¿Tiene este permiso, en forma `recurso:accion`? */
  puede: (permiso: string) => boolean
}

export const ContextoSesion = createContext<EstadoSesion | null>(null)

/**
 * Sesión en curso.
 *
 * Falla si no hay proveedor por encima en vez de devolver un objeto vacío:
 * un portal sin sesión montada es un error de programación, y descubrirlo al
 * arrancar es mucho más barato que descubrirlo cuando `usuario` sale nulo en
 * una pantalla concreta.
 */
export function useSesion(): EstadoSesion {
  const estado = use(ContextoSesion)
  if (!estado) {
    throw new Error('useSesion necesita <ProveedorSesion> por encima')
  }
  return estado
}
