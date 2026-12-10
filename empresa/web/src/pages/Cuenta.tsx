import { useState, type FormEvent } from 'react'
import { api, mensajeAmable } from '../lib/api'
import { useSesion } from '../lib/sesion'
import type { Usuario } from '../lib/tipos'
import { Aviso, Boton, Campo, Encabezado, Tarjeta } from '../components/ui'

export default function Cuenta() {
  const { usuario, actualizar } = useSesion()
  const [perfil, setPerfil] = useState({ nombre: usuario?.nombre ?? '', telefono: usuario?.telefono ?? '' })
  const [claves, setClaves] = useState({ actual: '', nueva: '' })
  const [estadoPerfil, setEstadoPerfil] = useState<{ ok?: string; error?: string }>({})
  const [estadoClave, setEstadoClave] = useState<{ ok?: string; error?: string }>({})
  const [ocupado, setOcupado] = useState<'perfil' | 'clave' | null>(null)

  async function guardarPerfil(e: FormEvent) {
    e.preventDefault()
    setOcupado('perfil')
    setEstadoPerfil({})
    try {
      const u = await api<Usuario>('/auth/perfil', 'PATCH', { nombre: perfil.nombre, telefono: perfil.telefono.trim() || undefined })
      actualizar(u)
      setEstadoPerfil({ ok: 'Datos guardados.' })
    } catch (problema) {
      setEstadoPerfil({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(null)
    }
  }

  async function cambiarClave(e: FormEvent) {
    e.preventDefault()
    setOcupado('clave')
    setEstadoClave({})
    try {
      await api('/auth/contrasena', 'POST', claves)
      setClaves({ actual: '', nueva: '' })
      setEstadoClave({ ok: 'Contraseña cambiada. Cerramos tus otras sesiones abiertas.' })
    } catch (problema) {
      setEstadoClave({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(null)
    }
  }

  return (
    <>
      <Encabezado titulo="Mi cuenta" descripcion={usuario?.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Datos personales">
          <form onSubmit={guardarPerfil} className="flex flex-col gap-4">
            {estadoPerfil.ok && <Aviso tono="exito">{estadoPerfil.ok}</Aviso>}
            {estadoPerfil.error && <Aviso tono="error">{estadoPerfil.error}</Aviso>}
            <Campo etiqueta="Nombre y apellidos" value={perfil.nombre} onChange={(e) => setPerfil({ ...perfil, nombre: e.target.value })} required minLength={3} maxLength={120} />
            <Campo etiqueta="Correo electrónico" value={usuario?.email ?? ''} disabled ayuda="Para cambiar el correo, escríbenos a soporte." />
            <Campo etiqueta="Celular o WhatsApp" type="tel" value={perfil.telefono} onChange={(e) => setPerfil({ ...perfil, telefono: e.target.value })} opcional />
            <Boton type="submit" cargando={ocupado === 'perfil'} className="self-start">Guardar</Boton>
          </form>
        </Tarjeta>
        <Tarjeta titulo="Contraseña">
          <form onSubmit={cambiarClave} className="flex flex-col gap-4">
            {estadoClave.ok && <Aviso tono="exito">{estadoClave.ok}</Aviso>}
            {estadoClave.error && <Aviso tono="error">{estadoClave.error}</Aviso>}
            <Campo etiqueta="Contraseña actual" type="password" value={claves.actual} onChange={(e) => setClaves({ ...claves, actual: e.target.value })} autoComplete="current-password" required />
            <Campo etiqueta="Contraseña nueva" type="password" value={claves.nueva} onChange={(e) => setClaves({ ...claves, nueva: e.target.value })} autoComplete="new-password" required ayuda="Al menos 10 caracteres, con letras y números." />
            <Boton type="submit" cargando={ocupado === 'clave'} className="self-start">Cambiar contraseña</Boton>
          </form>
        </Tarjeta>
      </div>
    </>
  )
}
