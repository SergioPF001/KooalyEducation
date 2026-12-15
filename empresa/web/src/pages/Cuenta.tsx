import { useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, KeyRound, LoaderCircle, LogOut, Monitor, ShieldCheck, Smartphone, UserRound } from 'lucide-react'
import { api, mensajeAmable } from '../lib/api'
import { useSesion } from '../lib/sesion'
import { useDatos } from '../lib/usarDatos'
import { fecha, hace } from '../lib/formato'
import type { Sesion, Usuario } from '../lib/tipos'
import { Aviso, Boton, Campo, Cargando, Encabezado, Insignia, unir } from '../components/ui'

interface Cuenta extends Usuario {
  creado_en: string
  ultimo_acceso: string | null
  google: boolean
}

type Seccion = 'perfil' | 'seguridad' | 'sesiones'

const SECCIONES: { clave: Seccion; texto: string; icono: typeof UserRound; detalle: string }[] = [
  { clave: 'perfil', texto: 'Perfil', icono: UserRound, detalle: 'Tus datos personales' },
  { clave: 'seguridad', texto: 'Seguridad', icono: KeyRound, detalle: 'Contraseña y acceso' },
  { clave: 'sesiones', texto: 'Sesiones', icono: Monitor, detalle: 'Dispositivos conectados' },
]

const ROL = { cliente: 'Cliente', asesor: 'Asesor de Kooaly', admin: 'Administrador de Kooaly' }

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

/** Un bloque de ajustes: título y descripción a la izquierda, contenido a la derecha. */
function Bloque({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-b border-outline-variant py-7 first:pt-0 last:border-b-0 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
      <div>
        <h2 className="text-sm font-semibold">{titulo}</h2>
        <p className="mt-1 text-sm text-on-surface-variant">{descripcion}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function Perfil({ cuenta, alGuardar }: { cuenta: Cuenta; alGuardar: (u: Usuario) => void }) {
  const [datos, setDatos] = useState({ nombre: cuenta.nombre, telefono: cuenta.telefono ?? '' })
  const [estado, setEstado] = useState<{ ok?: string; error?: string }>({})
  const [ocupado, setOcupado] = useState(false)
  const cambiado = datos.nombre !== cuenta.nombre || datos.telefono !== (cuenta.telefono ?? '')

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setEstado({})
    try {
      const u = await api<Usuario>('/auth/perfil', 'PATCH', { nombre: datos.nombre, telefono: datos.telefono.trim() || undefined })
      alGuardar(u)
      setEstado({ ok: 'Cambios guardados.' })
    } catch (problema) {
      setEstado({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-col gap-5 rounded-[9px] border border-outline-variant bg-surface-container-low p-5 sm:flex-row sm:items-center">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[9px] bg-surface-container-high text-xl font-semibold text-text-secondary">{iniciales(cuenta.nombre)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{cuenta.nombre}</p>
          <p className="truncate text-sm text-on-surface-variant">{cuenta.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Insignia tono={cuenta.rol === 'cliente' ? 'neutro' : 'info'}>{ROL[cuenta.rol]}</Insignia>
            {cuenta.google && <Insignia tono="exito">Google vinculado</Insignia>}
          </div>
        </div>
        <div className="text-sm text-on-surface-variant sm:text-right">
          <p>Miembro desde {fecha(cuenta.creado_en)}</p>
          {cuenta.ultimo_acceso && <p>Último ingreso {hace(cuenta.ultimo_acceso)}</p>}
        </div>
      </div>

      <form onSubmit={guardar}>
        <Bloque titulo="Información personal" descripcion="Así te verá el equipo de Kooaly y así te contactaremos.">
          <div className="flex flex-col gap-4">
            {estado.ok && <Aviso tono="exito">{estado.ok}</Aviso>}
            {estado.error && <Aviso tono="error">{estado.error}</Aviso>}
            <Campo etiqueta="Nombres y apellidos" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} required minLength={3} maxLength={120} autoComplete="name" />
            <Campo etiqueta="Celular o WhatsApp" type="tel" value={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} opcional placeholder="+51 999 999 999" autoComplete="tel" />
          </div>
        </Bloque>
        <Bloque titulo="Correo electrónico" descripcion="Con él ingresas y recibes avisos de pagos y soporte.">
          <Campo aria-label="Correo electrónico" value={cuenta.email} disabled ayuda="Para cambiarlo, escríbenos desde Soporte: verificamos que seas tú antes de hacerlo." />
        </Bloque>
        <div className="flex justify-end pt-2">
          <Boton type="submit" cargando={ocupado} disabled={!cambiado}>Guardar cambios</Boton>
        </div>
      </form>
    </>
  )
}

function Requisito({ cumple, children }: { cumple: boolean; children: ReactNode }) {
  return (
    <li className={unir('flex items-center gap-2 text-xs', cumple ? 'text-on-surface' : 'text-on-surface-variant')}>
      <span className={unir('flex h-4 w-4 items-center justify-center rounded-full', cumple ? 'bg-on-surface text-white' : 'border border-outline')}>
        {cumple && <Check size={10} strokeWidth={3.5} />}
      </span>
      {children}
    </li>
  )
}

function Seguridad({ cuenta }: { cuenta: Cuenta }) {
  const [claves, setClaves] = useState({ actual: '', nueva: '', repetida: '' })
  const [estado, setEstado] = useState<{ ok?: string; error?: string }>({})
  const [ocupado, setOcupado] = useState(false)
  const largo = claves.nueva.length >= 10
  const letras = /[A-Za-zÀ-ÿ]/.test(claves.nueva)
  const numeros = /\d/.test(claves.nueva)
  const coinciden = claves.nueva.length > 0 && claves.nueva === claves.repetida
  const valida = largo && letras && numeros && coinciden && claves.actual.length > 0

  async function cambiar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setEstado({})
    try {
      await api('/auth/contrasena', 'POST', { actual: claves.actual, nueva: claves.nueva })
      setClaves({ actual: '', nueva: '', repetida: '' })
      setEstado({ ok: 'Contraseña cambiada. Cerramos tus sesiones en otros dispositivos.' })
    } catch (problema) {
      setEstado({ error: mensajeAmable(problema) })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      <form onSubmit={cambiar}>
        <Bloque titulo="Contraseña" descripcion="Al cambiarla se cierran tus sesiones en otros dispositivos.">
          <div className="flex flex-col gap-4">
            {estado.ok && <Aviso tono="exito">{estado.ok}</Aviso>}
            {estado.error && <Aviso tono="error">{estado.error}</Aviso>}
            <Campo etiqueta="Contraseña actual" type="password" value={claves.actual} onChange={(e) => setClaves({ ...claves, actual: e.target.value })} autoComplete="current-password" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Contraseña nueva" type="password" value={claves.nueva} onChange={(e) => setClaves({ ...claves, nueva: e.target.value })} autoComplete="new-password" />
              <Campo etiqueta="Repite la contraseña" type="password" value={claves.repetida} onChange={(e) => setClaves({ ...claves, repetida: e.target.value })} autoComplete="new-password" />
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              <Requisito cumple={largo}>Al menos 10 caracteres</Requisito>
              <Requisito cumple={letras}>Incluye letras</Requisito>
              <Requisito cumple={numeros}>Incluye números</Requisito>
              <Requisito cumple={coinciden}>Ambas coinciden</Requisito>
            </ul>
            {cuenta.google && (
              <p className="text-xs text-on-surface-variant">¿Creaste tu cuenta con Google y no tienes contraseña? Pide una desde «¿Olvidaste tu contraseña?» en la pantalla de ingreso.</p>
            )}
            <div className="flex justify-end">
              <Boton type="submit" cargando={ocupado} disabled={!valida}>Cambiar contraseña</Boton>
            </div>
          </div>
        </Bloque>
      </form>
      <Bloque titulo="Acceso con Google" descripcion="Ingresa con un clic usando tu cuenta de Google.">
        <div className="flex items-center gap-3 rounded-[8px] border border-outline-variant px-4 py-3.5">
          <ShieldCheck size={20} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{cuenta.google ? 'Cuenta de Google vinculada' : 'Sin vincular'}</p>
            <p className="text-xs text-on-surface-variant">
              {cuenta.google
                ? `Puedes ingresar con «Continuar con Google» usando ${cuenta.email}.`
                : `Se vincula sola la primera vez que ingreses con «Continuar con Google» usando ${cuenta.email}.`}
            </p>
          </div>
          <Insignia tono={cuenta.google ? 'exito' : 'neutro'}>{cuenta.google ? 'Activo' : 'Inactivo'}</Insignia>
        </div>
      </Bloque>
    </>
  )
}

/** «Edge en Windows» a partir del User-Agent; sin pretender exactitud. */
function dispositivo(agente: string | null): { nombre: string; movil: boolean } {
  const a = agente ?? ''
  const navegador = /Edg\//.test(a) ? 'Edge' : /OPR\//.test(a) ? 'Opera' : /Firefox\//.test(a) ? 'Firefox' : /Chrome\//.test(a) ? 'Chrome' : /Safari\//.test(a) ? 'Safari' : 'Navegador'
  const sistema = /iPhone|iPad/.test(a) ? 'iOS' : /Android/.test(a) ? 'Android' : /Windows/.test(a) ? 'Windows' : /Mac OS X/.test(a) ? 'macOS' : /Linux/.test(a) ? 'Linux' : 'otro sistema'
  return { nombre: `${navegador} en ${sistema}`, movil: /Mobile|iPhone|Android/.test(a) }
}

function Sesiones() {
  const { datos, cargando, error, recargar } = useDatos<Sesion[]>('/auth/sesiones')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const otras = (datos ?? []).filter((s) => !s.actual).length

  async function cerrar(clave: string, accion: () => Promise<unknown>) {
    setOcupado(clave)
    setFallo(null)
    try {
      await accion()
      recargar()
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <Bloque titulo="Sesiones activas" descripcion="Dispositivos donde tu cuenta está abierta. Si no reconoces uno, ciérralo y cambia tu contraseña.">
      {fallo && (
        <div className="mb-4">
          <Aviso tono="error">{fallo}</Aviso>
        </div>
      )}
      {cargando && !datos ? (
        <Cargando />
      ) : error ? (
        <Aviso tono="error">{error}</Aviso>
      ) : (
        <>
          <ul className="divide-y divide-outline-variant overflow-hidden rounded-[9px] border border-outline-variant">
            {datos?.map((s) => {
              const d = dispositivo(s.agente)
              const Icono = d.movil ? Smartphone : Monitor
              return (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3.5">
                  <Icono size={20} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {d.nombre}
                      {s.actual && <Insignia tono="exito">Este dispositivo</Insignia>}
                    </p>
                    <p className="truncate text-xs text-on-surface-variant">
                      {s.ip ? `IP ${s.ip.replace(/^::ffff:/, '')} · ` : ''}
                      {s.actual ? 'Activa ahora' : `Última actividad ${hace(s.ultimo_uso)}`} · Iniciada el {fecha(s.creado_en)}
                    </p>
                  </div>
                  {!s.actual && (
                    <Boton variante="secundario" className="h-8 px-3 text-xs" cargando={ocupado === s.id} onClick={() => void cerrar(s.id, () => api(`/auth/sesiones/${s.id}`, 'DELETE'))}>
                      Cerrar
                    </Boton>
                  )}
                </li>
              )
            })}
          </ul>
          {otras > 0 && (
            <div className="mt-4 flex justify-end">
              <Boton variante="secundario" icono={ocupado === 'todas' ? <LoaderCircle size={16} className="animate-spin" /> : <LogOut size={16} />} disabled={ocupado !== null} onClick={() => void cerrar('todas', () => api('/auth/sesiones/cerrar-otras', 'POST'))}>
                {otras === 1 ? 'Cerrar la otra sesión' : `Cerrar las otras ${otras} sesiones`}
              </Boton>
            </div>
          )}
        </>
      )}
    </Bloque>
  )
}

export default function CuentaPagina() {
  const { actualizar } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const seccion = (SECCIONES.find((s) => s.clave === parametros.get('seccion'))?.clave ?? 'perfil') as Seccion
  const { datos: cuenta, cargando, error, recargar } = useDatos<Cuenta>('/auth/cuenta')

  return (
    <>
      <Encabezado titulo="Mi cuenta" descripcion="Administra tu perfil, la seguridad de tu acceso y tus sesiones." />
      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Secciones de la cuenta" className="flex gap-1 overflow-x-auto lg:flex-col">
          {SECCIONES.map((s) => (
            <button
              key={s.clave}
              type="button"
              onClick={() => setParametros(s.clave === 'perfil' ? {} : { seccion: s.clave }, { replace: true })}
              aria-current={seccion === s.clave ? 'page' : undefined}
              className={unir(
                'flex shrink-0 items-center gap-3 rounded-[8px] border px-3 py-2.5 text-left text-sm transition-colors',
                seccion === s.clave ? 'border-outline-variant bg-surface-container font-semibold text-on-surface' : 'border-transparent text-text-secondary hover:bg-surface-hover hover:text-on-surface',
              )}
            >
              <s.icono size={18} strokeWidth={2} className={seccion === s.clave ? 'text-on-surface' : 'text-on-surface-variant'} />
              <span>
                <span className="block">{s.texto}</span>
                <span className="hidden text-xs font-normal text-on-surface-variant lg:block">{s.detalle}</span>
              </span>
            </button>
          ))}
        </nav>
        <div key={seccion} className="aparecer min-w-0 rounded-[9px] border border-outline-variant bg-surface p-5 sm:p-6">
          {cargando && !cuenta ? (
            <Cargando />
          ) : error || !cuenta ? (
            <Aviso tono="error">{error}</Aviso>
          ) : seccion === 'perfil' ? (
            <Perfil
              cuenta={cuenta}
              alGuardar={(u) => {
                actualizar(u)
                recargar()
              }}
            />
          ) : seccion === 'seguridad' ? (
            <Seguridad cuenta={cuenta} />
          ) : (
            <Sesiones />
          )}
        </div>
      </div>
    </>
  )
}
