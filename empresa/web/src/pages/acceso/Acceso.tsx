import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { Aviso, Boton, Campo } from '../../components/ui'

const LANDING = import.meta.env.VITE_LANDING_URL || `${window.location.protocol}//${window.location.hostname}:5177`

const PASOS = [
  ['Crea tu cuenta', 'Con tu correo y una contraseña.'],
  ['Completa la solicitud', 'Los datos de tu institución, encargados, dominio y RUC.'],
  ['Conversa con un asesor', 'Por WhatsApp o correo resolvemos tus dudas y acordamos el servicio.'],
  ['Paga y empezamos', 'Tus portales quedan listos en 1 a 3 días hábiles.'],
]

function Marco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 py-8 sm:px-10">
        <a href={LANDING} className="w-fit">
          <img src="/kooaly-marca.png" alt="Kooaly" className="h-8 w-auto" />
        </a>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[28px] font-bold tracking-tight">{titulo}</h1>
          {subtitulo && <p className="mt-2 text-sm text-on-surface-variant">{subtitulo}</p>}
          <div className="mt-8">{children}</div>
        </div>
        <p className="text-xs text-text-muted">
          © {new Date().getFullYear()} Kooaly ·{' '}
          <a className="hover:text-on-surface" href={`${LANDING}/terminos-y-condiciones`}>Términos</a> ·{' '}
          <a className="hover:text-on-surface" href={`${LANDING}/politica-de-privacidad`}>Privacidad</a>
        </p>
      </div>
      <aside className="relative hidden overflow-hidden bg-[#0b0d12] px-12 py-14 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-[#7c5cff]/25 blur-3xl" />
        <div className="relative max-w-md">
          <p className="text-sm font-semibold text-white/60">Kooaly para instituciones</p>
          <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight">Lleva tu institución a Kooaly en cuatro pasos.</h2>
          <ol className="mt-10 flex flex-col gap-6">
            {PASOS.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 text-sm font-semibold">{i + 1}</span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="mt-0.5 text-sm text-white/60">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  )
}

function CampoContrasena(props: { etiqueta: string; valor: string; onCambio: (v: string) => void; ayuda?: string; autoComplete: string }) {
  const [ver, setVer] = useState(false)
  return (
    <div className="relative">
      <Campo
        etiqueta={props.etiqueta}
        type={ver ? 'text' : 'password'}
        value={props.valor}
        onChange={(e) => props.onCambio(e.target.value)}
        autoComplete={props.autoComplete}
        ayuda={props.ayuda}
        required
        className="pr-11"
      />
      <button
        type="button"
        onClick={() => setVer(!ver)}
        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        className="absolute top-[30px] right-2 rounded-full p-2 text-on-surface-variant hover:text-on-surface"
      >
        {ver ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

const destinoDe = (rol: string) => (rol === 'cliente' ? '/' : '/equipo')

/** A dónde volver tras ingresar: solo rutas internas, nunca otro sitio. */
function useVolver() {
  const [parametros] = useSearchParams()
  const volver = parametros.get('volver')
  return volver && /^\/(?![/\\])/.test(volver) ? volver : null
}

export function Ingresar() {
  const { usuario, ingresar } = useSesion()
  const navegar = useNavigate()
  const volver = useVolver()
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  if (usuario) return <Navigate to={volver ?? destinoDe(usuario.rol)} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const u = await ingresar(email, contrasena)
      navegar(volver ?? destinoDe(u.rol), { replace: true })
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco
      titulo="Ingresa a tu cuenta"
      subtitulo={
        <>
          ¿Aún no tienes cuenta?{' '}
          <Link to="/registro" className="font-semibold text-primary hover:underline">Regístrate para contratar Kooaly</Link>
        </>
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        {error && <Aviso tono="error">{error}</Aviso>}
        <Campo etiqueta="Correo electrónico" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        <CampoContrasena etiqueta="Contraseña" valor={contrasena} onCambio={setContrasena} autoComplete="current-password" />
        <Link to="/olvide" className="-mt-1 w-fit text-sm font-medium text-primary hover:underline">¿Olvidaste tu contraseña?</Link>
        <Boton type="submit" cargando={enviando} className="mt-2 h-11">Ingresar</Boton>
      </form>
    </Marco>
  )
}

export function Registro() {
  const { usuario, registrar } = useSesion()
  const navegar = useNavigate()
  const [datos, setDatos] = useState({ nombre: '', email: '', telefono: '', contrasena: '' })
  const [acepta, setAcepta] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  if (usuario) return <Navigate to={destinoDe(usuario.rol)} replace />
  const cambiar = (k: keyof typeof datos) => (e: { target: { value: string } }) => setDatos({ ...datos, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!acepta) return setError('Para crear la cuenta acepta los términos y la política de privacidad.')
    setEnviando(true)
    setError(null)
    try {
      await registrar({ ...datos, telefono: datos.telefono.trim() || undefined })
      navegar('/', { replace: true })
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco
      titulo="Crea tu cuenta"
      subtitulo={
        <>
          ¿Ya tienes cuenta? <Link to="/ingresar" className="font-semibold text-primary hover:underline">Ingresa</Link>
        </>
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        {error && <Aviso tono="error">{error}</Aviso>}
        <Campo etiqueta="Nombre y apellidos" value={datos.nombre} onChange={cambiar('nombre')} autoComplete="name" required minLength={3} autoFocus />
        <Campo etiqueta="Correo electrónico" type="email" value={datos.email} onChange={cambiar('email')} autoComplete="email" required />
        <Campo etiqueta="Celular o WhatsApp" type="tel" value={datos.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="+51 999 999 999" opcional />
        <CampoContrasena etiqueta="Contraseña" valor={datos.contrasena} onCambio={(v) => setDatos({ ...datos, contrasena: v })} autoComplete="new-password" ayuda="Al menos 10 caracteres, con letras y números." />
        <label className="flex items-start gap-2.5 text-sm text-text-secondary">
          <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2d6ef0]" />
          <span>
            Acepto los <a href={`${LANDING}/terminos-y-condiciones`} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">términos y condiciones</a> y la{' '}
            <a href={`${LANDING}/politica-de-privacidad`} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">política de privacidad</a>.
          </span>
        </label>
        <Boton type="submit" cargando={enviando} className="mt-2 h-11">Crear cuenta</Boton>
      </form>
    </Marco>
  )
}

export function Olvide() {
  const [email, setEmail] = useState('')
  const [listo, setListo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      await api('/auth/olvide', 'POST', { email })
      setListo(true)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco titulo="Recupera tu contraseña" subtitulo="Te enviaremos un enlace para elegir una nueva.">
      {listo ? (
        <div className="flex flex-col gap-5">
          <Aviso tono="exito" titulo="Revisa tu correo">
            Si {email} tiene una cuenta en Kooaly, te llegará un enlace en unos minutos. Vence en 30 minutos.
          </Aviso>
          <Link to="/ingresar" className="text-sm font-semibold text-primary hover:underline">Volver a ingresar</Link>
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          {error && <Aviso tono="error">{error}</Aviso>}
          <Campo etiqueta="Correo electrónico" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
          <Boton type="submit" cargando={enviando} className="mt-2 h-11">Enviar enlace</Boton>
          <Link to="/ingresar" className="w-fit text-sm font-medium text-primary hover:underline">Volver a ingresar</Link>
        </form>
      )}
    </Marco>
  )
}

export function Restablecer() {
  const [parametros] = useSearchParams()
  const token = parametros.get('token') ?? ''
  const [contrasena, setContrasena] = useState('')
  const [listo, setListo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      await api('/auth/restablecer', 'POST', { token, contrasena })
      setListo(true)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco titulo="Elige una contraseña nueva">
      {listo ? (
        <div className="flex flex-col gap-5">
          <p className="flex items-center gap-2 text-sm font-medium text-on-success-container">
            <CheckCircle2 size={18} /> Listo, tu contraseña cambió.
          </p>
          <Link to="/ingresar" className="w-fit text-sm font-semibold text-primary hover:underline">Ingresar ahora</Link>
        </div>
      ) : !token ? (
        <Aviso tono="error">El enlace está incompleto. Pide uno nuevo desde «¿Olvidaste tu contraseña?».</Aviso>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          {error && <Aviso tono="error">{error}</Aviso>}
          <CampoContrasena etiqueta="Contraseña nueva" valor={contrasena} onCambio={setContrasena} autoComplete="new-password" ayuda="Al menos 10 caracteres, con letras y números." />
          <Boton type="submit" cargando={enviando} className="mt-2 h-11">Guardar contraseña</Boton>
        </form>
      )}
    </Marco>
  )
}
