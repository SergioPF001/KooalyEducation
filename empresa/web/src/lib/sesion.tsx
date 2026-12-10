import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ErrorApi } from './api'
import type { Usuario } from './tipos'

interface Sesion {
  usuario: Usuario | null
  cargando: boolean
  equipo: boolean
  ingresar: (email: string, contrasena: string) => Promise<Usuario>
  registrar: (datos: { nombre: string; email: string; telefono?: string; contrasena: string }) => Promise<Usuario>
  salir: () => Promise<void>
  actualizar: (usuario: Usuario) => void
}

const Contexto = createContext<Sesion | null>(null)

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    api<Usuario>('/auth/yo')
      .then(setUsuario)
      .catch((e: unknown) => {
        if (!(e instanceof ErrorApi) || e.estado !== 401) console.error(e)
      })
      .finally(() => setCargando(false))
  }, [])

  const ingresar = useCallback(async (email: string, contrasena: string) => {
    const u = await api<Usuario>('/auth/ingresar', 'POST', { email, contrasena })
    setUsuario(u)
    return u
  }, [])

  const registrar = useCallback(async (datos: { nombre: string; email: string; telefono?: string; contrasena: string }) => {
    const u = await api<Usuario>('/auth/registro', 'POST', datos)
    setUsuario(u)
    return u
  }, [])

  const salir = useCallback(async () => {
    await api('/auth/salir', 'POST').catch(() => undefined)
    setUsuario(null)
  }, [])

  const valor = useMemo<Sesion>(
    () => ({
      usuario,
      cargando,
      equipo: usuario?.rol === 'asesor' || usuario?.rol === 'admin',
      ingresar,
      registrar,
      salir,
      actualizar: setUsuario,
    }),
    [usuario, cargando, ingresar, registrar, salir],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion(): Sesion {
  const s = useContext(Contexto)
  if (!s) throw new Error('useSesion fuera de ProveedorSesion')
  return s
}
