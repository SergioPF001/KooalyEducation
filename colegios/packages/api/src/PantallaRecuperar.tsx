import { esAccesoCentral, urlDeAcceso } from './portales'
import { PantallaCargando } from './Cargando'
import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { prepararDesafioDeAcceso } from './cliente'
import { api } from './endpoints'
import { ErrorApi } from './errores'
import { Girador } from './Cargando'
import { MarcoAcceso, type EnlacesDelPie } from './PantallaAcceso'

/** Recuperación mediante OTP, sin enlaces reutilizables ni contraseñas temporales. */
export function PantallaRecuperar(props: { enlaces?: EnlacesDelPie }) {
  if (!esAccesoCentral()) {
    window.location.replace(urlDeAcceso('/recuperar'))
    return <PantallaCargando que="Abriendo recuperación" />
  }
  return <FormularioRecuperar {...props} />
}

function FormularioRecuperar({ enlaces }: { enlaces?: EnlacesDelPie }) {
  /* La verificación anti-bots del pedido de código, resuelta de antemano. */
  useEffect(() => prepararDesafioDeAcceso(), [])
  const [email, setEmail] = useState('')
  const [paso, setPaso] = useState<'email' | 'codigo' | 'contrasena'>('email')
  const [restablecida, setRestablecida] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [autorizacion, setAutorizacion] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enCurso, setEnCurso] = useState(false)

  const idEmail = useId()
  const idCodigo = useId()
  const idNueva = useId()
  const idRepetida = useId()

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setEnCurso(true)
    setError(null)
    try {
      await api.recuperarContrasena(email.trim())
      setPaso('codigo')
    } catch (problema: unknown) {
      setError(mensajeError(problema, 'No se pudo enviar la solicitud'))
    } finally {
      setEnCurso(false)
    }
  }

  async function verificarCodigo(evento: FormEvent) {
    evento.preventDefault()
    setEnCurso(true)
    setError(null)
    try {
      const resultado = await api.verificarCodigoRecuperacion(email.trim(), codigo)
      setAutorizacion(resultado.autorizacion)
      setPaso('contrasena')
      setCodigo('')
    } catch (problema: unknown) {
      setError(
        problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
          ? '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'
          : 'El código no es válido o ya venció. Solicita uno nuevo e inténtalo otra vez.',
      )
    } finally {
      setEnCurso(false)
    }
  }

  async function restablecer(evento: FormEvent) {
    evento.preventDefault()
    if (!autorizacion) {
      setPaso('codigo')
      setError('Confirma primero el código de seguridad.')
      return
    }
    if (nueva !== repetida) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setEnCurso(true)
    setError(null)
    try {
      await api.restablecerContrasenaConOtp(autorizacion, nueva)
      setRestablecida(true)
    } catch (problema: unknown) {
      setError(
        problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
          ? '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'
          : 'El código no es válido o ya venció. Solicita uno nuevo e inténtalo otra vez.',
      )
    } finally {
      setEnCurso(false)
    }
  }

  return (
    <MarcoAcceso enlaces={enlaces}>
      <h1 className="text-[30px] font-semibold leading-8 text-on-surface">Recuperar contraseña</h1>

      {restablecida ? (
        <>
          <p className="pt-6 text-sm leading-6 text-on-surface-variant">
            Listo. Tu contraseña se actualizó y cerramos las sesiones anteriores por seguridad.
          </p>
          <p className="pt-6 text-center text-sm leading-5 text-on-surface-variant">
            <Link to="/login" className="font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary">
              Volver a iniciar sesión
            </Link>
          </p>
        </>
      ) : paso === 'codigo' ? (
        <>
          <p className="pt-6 text-sm leading-6 text-on-surface-variant">
            Hemos enviado un código a la dirección de correo que ingresaste. ¡No olvides revisar la bandeja de spam! Usalo antes de que venza.
          </p>
          <form onSubmit={verificarCodigo} className="flex flex-col gap-4 pt-6">
            <CampoOtp id={idCodigo} valor={codigo} alCambiar={setCodigo} deshabilitado={enCurso} />
            <Alerta error={error} />
            <BotonEnviar deshabilitado={enCurso || codigo.length !== 6} enCurso={enCurso} texto="Continuar" textoEnCurso="Verificando…" />
          </form>
          <button
            type="button"
            disabled={enCurso}
            onClick={() => { setPaso('email'); setCodigo(''); setError(null) }}
            className="mt-5 w-full text-center text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            Usar otro correo
          </button>
        </>
      ) : paso === 'contrasena' ? (
        <>
          <p className="pt-6 text-sm leading-6 text-on-surface-variant">
            Código confirmado. Ahora creá una contraseña nueva para recuperar tu acceso.
          </p>
          <form onSubmit={restablecer} className="flex flex-col gap-4 pt-6">
            <CampoNuevaContrasena id={idNueva} etiqueta="Nueva contraseña" valor={nueva} alCambiar={setNueva} deshabilitado={enCurso} ayuda="Mínimo 10 caracteres" />
            <CampoNuevaContrasena id={idRepetida} etiqueta="Repetir nueva contraseña" valor={repetida} alCambiar={setRepetida} deshabilitado={enCurso} />
            <Alerta error={error} />
            <BotonEnviar deshabilitado={enCurso || nueva.length < 10 || repetida.length < 10} enCurso={enCurso} texto="Restablecer contraseña" textoEnCurso="Actualizando…" />
          </form>
        </>
      ) : (
        <>
          <p className="pt-6 text-sm leading-6 text-on-surface-variant">
            Te enviaremos un código de seguridad para que puedas crear una contraseña nueva.
          </p>
          <form onSubmit={enviar} className="flex flex-col gap-4 pt-6">
            <div className="flex flex-col gap-2.5">
              <label htmlFor={idEmail} className="text-sm font-medium leading-5 text-on-surface">Correo electrónico</label>
              <input
                id={idEmail}
                type="email"
                autoComplete="username"
                required
                autoFocus
                disabled={enCurso}
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="correo@kooaly.edu.pe"
                className="h-9 w-full rounded-[7px] border border-outline-variant bg-surface-container px-3 text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
              />
            </div>
            <Alerta error={error} />
            <BotonEnviar deshabilitado={enCurso} enCurso={enCurso} texto="Enviar código" textoEnCurso="Enviando…" />
          </form>
          <p className="pt-6 text-center text-sm leading-5 text-on-surface-variant">
            ¿Ya la recordaste?{' '}
            <Link to="/login" className="font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary">
              Inicia sesión
            </Link>
          </p>
        </>
      )}
    </MarcoAcceso>
  )
}

function CampoOtp({ id, valor, alCambiar, deshabilitado }: { id: string; valor: string; alCambiar: (valor: string) => void; deshabilitado: boolean }) {
  return <div className="flex flex-col gap-2.5">
    <label htmlFor={id} className="text-sm font-medium leading-5 text-on-surface">Código de seguridad</label>
    <input id={id} inputMode="numeric" autoComplete="one-time-code" required maxLength={6} disabled={deshabilitado} value={valor} onChange={e => alCambiar(e.target.value.replace(/\D/g, ''))} placeholder="000000" className="h-9 w-full rounded-[7px] border border-outline-variant bg-surface-container px-3 text-center font-mono text-base font-bold tracking-[0.35em] text-on-surface shadow-xs outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60" />
  </div>
}

function CampoNuevaContrasena({ id, etiqueta, valor, alCambiar, deshabilitado, ayuda }: { id: string; etiqueta: string; valor: string; alCambiar: (valor: string) => void; deshabilitado: boolean; ayuda?: string }) {
  const [mostrar, setMostrar] = useState(false)
  return <div className="flex flex-col gap-2.5">
    <label htmlFor={id} className="text-sm font-medium leading-5 text-on-surface">{etiqueta}</label>
    <div className="relative">
      <input id={id} type={mostrar ? 'text' : 'password'} autoComplete="new-password" required minLength={10} disabled={deshabilitado} value={valor} onChange={e => alCambiar(e.target.value)} placeholder={ayuda ?? '••••••••'} className="h-9 w-full rounded-[7px] border border-outline-variant bg-surface-container py-2 pl-3 pr-10 [&::-ms-reveal]:hidden text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60" />
      <button type="button" onClick={() => setMostrar(valor => !valor)} disabled={deshabilitado} aria-label={mostrar ? `Ocultar ${etiqueta.toLowerCase()}` : `Mostrar ${etiqueta.toLowerCase()}`} aria-pressed={mostrar} className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-[7px] text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
        {mostrar ? <EyeOff size={16} strokeWidth={1.8} /> : <Eye size={16} strokeWidth={1.8} />}
      </button>
    </div>
  </div>
}

function Alerta({ error }: { error: string | null }) {
  return error ? <p role="alert" className="rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">{error}</p> : null
}

function BotonEnviar({ deshabilitado, enCurso, texto, textoEnCurso }: { deshabilitado: boolean; enCurso: boolean; texto: string; textoEnCurso: string }) {
  return <button type="submit" disabled={deshabilitado} className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-sm font-medium leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
    {enCurso && <Girador className="border-on-action/40 border-t-on-action" />}
    {enCurso ? textoEnCurso : texto}
  </button>
}

function mensajeError(problema: unknown, porDefecto: string): string {
  return problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
    ? '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'
    : porDefecto
}
