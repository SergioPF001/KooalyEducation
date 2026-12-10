import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  alCambiarSesion,
  cerrarSesion as cerrarEnServidor,
  iniciarSesion as entrarEnServidor,
  verificarMfa as verificarMfaEnServidor,
  refrescar,
  type UsuarioSesion,
} from './cliente'
import { api } from './endpoints'
import { ContextoSesion, type Actor, type EstadoSesion } from './sesion'

/**
 * Monta la sesión y la mantiene.
 *
 * Al arrancar pregunta por `/auth/refrescar`, no por `localStorage`: el token
 * de acceso y el refresco viven en cookies `HttpOnly` que solo el servidor
 * puede leer. Si la cookie sirve, volvemos con sesión; si no, al login. Ese viaje
 * extra al abrir es el precio de no dejar un token en disco.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null)
  const [actor, setActor] = useState<Actor | null>(null)
  const [comprobando, setComprobando] = useState(true)
  const revision = useRef(0)
  const resolucion = useRef<Promise<void>>(Promise.resolve())

  const resolver = useCallback(async (nuevo: UsuarioSesion | null) => {
    const actual = ++revision.current
    setUsuario(nuevo)
    setActor(null)
    setComprobando(nuevo !== null)
    if (!nuevo) return
    try {
      const quien = await api.yo()
      if (actual !== revision.current) return
      if (quien.usuarioId !== nuevo.id) throw new Error('La sesión cambió. Vuelve a ingresar.')
      setActor(quien)
      setUsuario({ ...nuevo, roles: quien.roles })
    } catch (error) {
      if (actual === revision.current) {
        setUsuario(null)
        setActor(null)
      }
      throw error
    } finally {
      if (actual === revision.current) setComprobando(false)
    }
  }, [])

  /* El cliente avisa cuando un 401 no se pudo refrescar: la sesión murió por
     su cuenta y la interfaz tiene que enterarse sin que nadie pulse nada. */
  useEffect(
    () =>
      alCambiarSesion(nuevo => {
        resolucion.current = resolver(nuevo)
        void resolucion.current.catch(() => {})
      }),
    [resolver]
  )

  useEffect(() => {
    let vigente = true
    const inicial = revision.current

    void (async () => {
      const sesion = await refrescar()
      if (!vigente || inicial !== revision.current) return
      try {
        await resolver(sesion?.usuario ?? null)
      } catch {
        // Sin identidad y permisos verificables se mantiene cerrado el portal.
      }
    })()

    return () => {
      vigente = false
      revision.current += 1
    }
  }, [resolver])

  /* Devuelve el usuario: quien llama necesita sus roles en el acto para
     decidir a qué portal mandarlo, y esperar al siguiente render sería una
     pantalla de por medio. */
  const entrar = useCallback(async (email: string, contrasena: string) => {
    const quien = await entrarEnServidor(email, contrasena)
    if ('requiereMfa' in quien) return quien
    await resolucion.current
    return quien
  }, [])

  const verificarMfa = useCallback(async (desafioId: string, codigo: string) => {
    const quien = await verificarMfaEnServidor(desafioId, codigo)
    await resolucion.current
    return quien
  }, [])

  const salir = useCallback(async () => {
    await cerrarEnServidor()
    setUsuario(null)
    setActor(null)
  }, [])

  const puede = useCallback(
    (permiso: string) => actor?.permisos.includes(permiso) ?? false,
    [actor]
  )

  const valor = useMemo<EstadoSesion>(
    () => ({ usuario, actor, comprobando, entrar, verificarMfa, salir, puede }),
    [usuario, actor, comprobando, entrar, verificarMfa, salir, puede]
  )

  return <ContextoSesion value={valor}>{children}</ContextoSesion>
}
