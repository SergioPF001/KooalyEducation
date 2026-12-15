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
import { AvisoDeCampo, colorDeCampo, errorDeCorreo, trasEditar, verCampo, type Fallo } from './FalloDeCampo'

type CampoRecuperar = 'email' | 'codigo' | 'nueva' | 'repetida'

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
  const [fallo, setFallo] = useState<Fallo<CampoRecuperar> | null>(null)
  const [enCurso, setEnCurso] = useState(false)

  const idEmail = useId()
  const idCodigo = useId()
  const idNueva = useId()
  const idRepetida = useId()

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    const malCorreo = errorDeCorreo(email)
    if (malCorreo) {
      setFallo({ campos: { email: malCorreo } })
      return
    }
    setEnCurso(true)
    setFallo(null)
    try {
      await api.recuperarContrasena(email.trim())
      setPaso('codigo')
    } catch (problema: unknown) {
      setFallo({ general: mensajeError(problema, 'No se pudo enviar la solicitud') })
    } finally {
      setEnCurso(false)
    }
  }

  async function verificarCodigo(evento: FormEvent) {
    evento.preventDefault()
    setEnCurso(true)
    setFallo(null)
    try {
      const resultado = await api.verificarCodigoRecuperacion(email.trim(), codigo)
      setAutorizacion(resultado.autorizacion)
      setPaso('contrasena')
      setCodigo('')
    } catch (problema: unknown) {
      setFallo(
        sinConexion(problema)
          ? { general: MENSAJE_SIN_CONEXION }
          : { campos: { codigo: 'El código no es válido o ya venció. Solicita uno nuevo e inténtalo otra vez.' } },
      )
    } finally {
      setEnCurso(false)
    }
  }

  async function restablecer(evento: FormEvent) {
    evento.preventDefault()
    if (!autorizacion) {
      setPaso('codigo')
      setFallo({ campos: { codigo: 'Confirma primero el código de seguridad.' } })
      return
    }
    if (nueva !== repetida) {
      setFallo({ campos: { repetida: 'Las contraseñas no coinciden.' } })
      return
    }
    setEnCurso(true)
    setFallo(null)
    try {
      await api.restablecerContrasenaConOtp(autorizacion, nueva)
      setRestablecida(true)
    } catch (problema: unknown) {
      setFallo({
        general: sinConexion(problema)
          ? MENSAJE_SIN_CONEXION
          : 'El código no es válido o ya venció. Solicita uno nuevo e inténtalo otra vez.',
      })
    } finally {
      setEnCurso(false)
    }
  }

  const vistaEmail = verCampo(fallo, 'email', true)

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
          <form onSubmit={verificarCodigo} noValidate className="flex flex-col gap-4 pt-6">
            <CampoOtp id={idCodigo} valor={codigo} alCambiar={v => { setCodigo(v); setFallo(f => trasEditar(f, 'codigo')) }} deshabilitado={enCurso} {...verCampo(fallo, 'codigo', true)} />
            <BotonEnviar deshabilitado={enCurso || codigo.length !== 6} enCurso={enCurso} texto="Continuar" textoEnCurso="Verificando…" />
          </form>
          <button
            type="button"
            disabled={enCurso}
            onClick={() => { setPaso('email'); setCodigo(''); setFallo(null) }}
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
          <form onSubmit={restablecer} noValidate className="flex flex-col gap-4 pt-6">
            <CampoNuevaContrasena id={idNueva} etiqueta="Nueva contraseña" valor={nueva} alCambiar={v => { setNueva(v); setFallo(f => trasEditar(f, 'nueva')) }} deshabilitado={enCurso} ayuda="Mínimo 10 caracteres" {...verCampo(fallo, 'nueva')} />
            <CampoNuevaContrasena id={idRepetida} etiqueta="Repetir nueva contraseña" valor={repetida} alCambiar={v => { setRepetida(v); setFallo(f => trasEditar(f, 'repetida')) }} deshabilitado={enCurso} {...verCampo(fallo, 'repetida', true)} />
            <BotonEnviar deshabilitado={enCurso || nueva.length < 10 || repetida.length < 10} enCurso={enCurso} texto="Restablecer contraseña" textoEnCurso="Actualizando…" />
          </form>
        </>
      ) : (
        <>
          <p className="pt-6 text-sm leading-6 text-on-surface-variant">
            Te enviaremos un código de seguridad para que puedas crear una contraseña nueva.
          </p>
          <form onSubmit={enviar} noValidate className="flex flex-col gap-4 pt-6">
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
                onChange={e => { setEmail(e.target.value); setFallo(f => trasEditar(f, 'email')) }}
                placeholder="correo@kooaly.edu.pe"
                aria-invalid={vistaEmail.invalido || undefined}
                aria-describedby={vistaEmail.aviso ? `${idEmail}-aviso` : undefined}
                className={`h-9 w-full rounded-[7px] border px-3 text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(vistaEmail.invalido)}`}
              />
              {vistaEmail.aviso && <AvisoDeCampo id={`${idEmail}-aviso`}>{vistaEmail.aviso}</AvisoDeCampo>}
            </div>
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

/** Lo que comparten los campos de esta pantalla para mostrar su error. */
type ErrorDeCampo = { invalido?: boolean; aviso?: string | null }

function CampoOtp({ id, valor, alCambiar, deshabilitado, invalido = false, aviso }: { id: string; valor: string; alCambiar: (valor: string) => void; deshabilitado: boolean } & ErrorDeCampo) {
  return <div className="flex flex-col gap-2.5">
    <label htmlFor={id} className="text-sm font-medium leading-5 text-on-surface">Código de seguridad</label>
    <input id={id} inputMode="numeric" autoComplete="one-time-code" required maxLength={6} disabled={deshabilitado} value={valor} onChange={e => alCambiar(e.target.value.replace(/\D/g, ''))} placeholder="000000" aria-invalid={invalido || undefined} aria-describedby={aviso ? `${id}-aviso` : undefined} className={`h-9 w-full rounded-[7px] border px-3 text-center font-mono text-base font-bold tracking-[0.35em] text-on-surface shadow-xs outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(invalido)}`} />
    {aviso && <AvisoDeCampo id={`${id}-aviso`}>{aviso}</AvisoDeCampo>}
  </div>
}

function CampoNuevaContrasena({ id, etiqueta, valor, alCambiar, deshabilitado, ayuda, invalido = false, aviso }: { id: string; etiqueta: string; valor: string; alCambiar: (valor: string) => void; deshabilitado: boolean; ayuda?: string } & ErrorDeCampo) {
  const [mostrar, setMostrar] = useState(false)
  return <div className="flex flex-col gap-2.5">
    <label htmlFor={id} className="text-sm font-medium leading-5 text-on-surface">{etiqueta}</label>
    <div className="relative">
      <input id={id} type={mostrar ? 'text' : 'password'} autoComplete="new-password" required minLength={10} disabled={deshabilitado} value={valor} onChange={e => alCambiar(e.target.value)} placeholder={ayuda ?? '••••••••'} aria-invalid={invalido || undefined} aria-describedby={aviso ? `${id}-aviso` : undefined} className={`h-9 w-full rounded-[7px] border py-2 pl-3 pr-10 [&::-ms-reveal]:hidden text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(invalido)}`} />
      <button type="button" onClick={() => setMostrar(valor => !valor)} disabled={deshabilitado} aria-label={mostrar ? `Ocultar ${etiqueta.toLowerCase()}` : `Mostrar ${etiqueta.toLowerCase()}`} aria-pressed={mostrar} className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-[7px] text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
        {mostrar ? <EyeOff size={16} strokeWidth={1.8} /> : <Eye size={16} strokeWidth={1.8} />}
      </button>
    </div>
    {aviso && <AvisoDeCampo id={`${id}-aviso`}>{aviso}</AvisoDeCampo>}
  </div>
}

function BotonEnviar({ deshabilitado, enCurso, texto, textoEnCurso }: { deshabilitado: boolean; enCurso: boolean; texto: string; textoEnCurso: string }) {
  return <button type="submit" disabled={deshabilitado} className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-sm font-medium leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
    {enCurso && <Girador className="border-on-action/40 border-t-on-action" />}
    {enCurso ? textoEnCurso : texto}
  </button>
}

const MENSAJE_SIN_CONEXION = '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'

const sinConexion = (problema: unknown) => problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'

function mensajeError(problema: unknown, porDefecto: string): string {
  return sinConexion(problema) ? MENSAJE_SIN_CONEXION : porDefecto
}
