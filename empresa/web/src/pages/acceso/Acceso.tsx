import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUp, CheckCircle2, Eye, EyeOff, LoaderCircle, Lock } from 'lucide-react'
import { api, ErrorApi, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import BotonGoogle from '../../components/BotonGoogle'
import { unir } from '../../components/ui'

const LANDING = import.meta.env.VITE_LANDING_URL || `${window.location.protocol}//${window.location.hostname}:5177`

/* Esquinas del sistema de panel, también en las pantallas de acceso. */
const ESQUINA = 'rounded-[8px]'

/** Lo que el recuadro del panel derecho va escribiendo, una frase tras otra. */
const FRASES = [
  'Pídele a Kooaly los portales de tu colegio',
  'Quiero que alumnos, docentes y padres estén conectados',
  'Necesito cobrar las pensiones en línea',
  'Quiero las tareas, notas y mensajes en un solo lugar',
]

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Escribe y borra las frases como si alguien las tecleara. Quieto si se pide menos movimiento. */
function useTecleo(frases: string[]): string {
  const [texto, setTexto] = useState(() => (sinMovimiento() ? frases[0] : ''))
  useEffect(() => {
    if (sinMovimiento()) return
    let frase = 0
    let letras = 0
    let borrando = false
    let temporizador: number
    const paso = () => {
      const actual = frases[frase]
      if (!borrando) {
        letras++
        setTexto(actual.slice(0, letras))
        if (letras === actual.length) {
          borrando = true
          temporizador = window.setTimeout(paso, 2200)
          return
        }
        temporizador = window.setTimeout(paso, 45 + Math.random() * 55)
      } else {
        letras--
        setTexto(actual.slice(0, letras))
        if (letras === 0) {
          borrando = false
          frase = (frase + 1) % frases.length
          temporizador = window.setTimeout(paso, 450)
          return
        }
        temporizador = window.setTimeout(paso, 22)
      }
    }
    temporizador = window.setTimeout(paso, 600)
    return () => window.clearTimeout(temporizador)
  }, [frases])
  return texto
}

function PanelDegradado() {
  const texto = useTecleo(FRASES)
  return (
    <aside className={unir('sticky top-3 m-3 ml-0 hidden h-[calc(100vh-24px)] self-start overflow-hidden ring-1 ring-black/[0.06] lg:block', ESQUINA)} aria-hidden="true">
      {/* Degradado en escala de grises: negro arriba que se aclara hasta casi blanco abajo. */}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #050505 0%, #111 20%, #2e2e2e 38%, #6b6b6b 54%, #b4b4b4 72%, #e6e6e6 88%, #f6f6f6 100%)' }} />
      {/* Velo oscuro al centro y luz suave abajo y a los lados: le dan profundidad. */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(42% 46% at 50% 36%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.45) 45%, transparent 75%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(60% 38% at 50% 84%, rgba(255,255,255,0.7) 0%, transparent 70%)' }} />
      <div className="absolute inset-0 opacity-50 mix-blend-overlay" style={{ background: 'radial-gradient(120% 80% at 0% 55%, rgba(255,255,255,0.45), transparent 55%), radial-gradient(120% 80% at 100% 55%, rgba(255,255,255,0.35), transparent 55%)' }} />

      <div className="absolute inset-0 flex items-center justify-center px-10">
        <Link
          to="/registro"
          tabIndex={-1}
          className={unir(
            'flex w-full max-w-[460px] items-center gap-3 bg-white/85 py-3 pr-3 pl-5 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.55)] ring-1 ring-white/70 backdrop-blur-xl transition-transform hover:scale-[1.01]',
            ESQUINA,
          )}
        >
          <span className="min-w-0 flex-1 truncate text-[15px] text-[#111]">
            {texto}
            <span className="ml-px inline-block h-[18px] w-[1.5px] translate-y-[3px] animate-pulse bg-[#111]" />
          </span>
          <span className={unir('flex h-10 w-10 shrink-0 items-center justify-center bg-[#111] text-white', ESQUINA)}>
            <ArrowUp size={18} strokeWidth={2.25} />
          </span>
        </Link>
      </div>
    </aside>
  )
}

function Marco({ titulo, children, pie }: { titulo: string; children: ReactNode; pie?: ReactNode }) {
  return (
    <div className="grid min-h-full bg-white text-[#0b0d12] lg:grid-cols-2">
      <div className="relative flex flex-col px-6 py-8 sm:px-10">
        <a
          href={LANDING}
          aria-label="Volver al inicio"
          title="Volver al inicio"
          className="group absolute top-4 left-4 flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#e4e4e7] bg-white text-[#3f3f46] transition-colors hover:border-[#d4d4d8] hover:text-[#111]"
        >
          <ArrowLeft size={16} strokeWidth={2} className="transition-transform group-hover:-translate-x-0.5" />
        </a>
        <div className="mx-auto flex w-full max-w-[350px] flex-1 flex-col justify-center py-10">
          <a href={LANDING} aria-label="Ir a kooalyedu.com" className="mb-8 w-fit">
            <img src={`${import.meta.env.BASE_URL}kooaly-marca.png`} alt="Kooaly Educación" className="h-8 w-auto" />
          </a>
          <h1 className="mb-8 text-[28px] font-bold tracking-[-0.03em]">{titulo}</h1>
          {children}
          {pie && <div className="mt-6 border-t border-[#ececef] pt-5">{pie}</div>}
        </div>
        <p className="text-center text-xs text-[#a1a1aa] lg:text-left">
          © {new Date().getFullYear()} Kooaly ·{' '}
          <a className="hover:text-[#111]" href={`${LANDING}/terminos-y-condiciones`}>Términos</a> ·{' '}
          <a className="hover:text-[#111]" href={`${LANDING}/politica-de-privacidad`}>Privacidad</a>
        </p>
      </div>
      <PanelDegradado />
    </div>
  )
}

/**
 * Qué salió mal al enviar un formulario.
 *
 * `campos` dice qué campos se pintan de rojo: con su mensaje debajo, o solo
 * en rojo (`true`) cuando el fallo es de varios a la vez, como «correo o
 * contraseña incorrectos», que no puede decir cuál de los dos falla.
 * `general` es lo que no es culpa de ningún campo —sin conexión, demasiados
 * intentos—: va debajo del último campo, sin pintarlo de rojo.
 */
type Fallo<C extends string> = { campos?: Partial<Record<C, string | true>>; general?: string }

/** El rojo y el mensaje de un campo; `ultimo` es el que lleva el aviso general. */
function verCampo<C extends string>(fallo: Fallo<C> | null, campo: C, ultimo = false) {
  const propio = fallo?.campos?.[campo]
  return {
    invalido: Boolean(propio),
    aviso: typeof propio === 'string' ? propio : ultimo ? (fallo?.general ?? null) : null,
  }
}

/** Al corregir un campo se le quita el rojo; un fallo de todo el envío se va entero. */
function trasEditar<C extends string>(fallo: Fallo<C> | null, campo: C): Fallo<C> | null {
  if (!fallo || fallo.general) return null
  if (!fallo.campos?.[campo]) return fallo
  const campos = { ...fallo.campos }
  delete campos[campo]
  return Object.keys(campos).length ? { campos } : null
}

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/* Las mismas reglas que valida empresa-api (auth.dto.ts). */
const CLAVE_VALIDA = /^(?=.*[A-Za-zÀ-ÿ])(?=.*\d).{10,128}$/
const TELEFONO_VALIDO = /^\+?[0-9 ()-]{7,20}$/
const MENSAJE_CLAVE = 'La contraseña necesita al menos 10 caracteres, con letras y números.'

function errorDeCorreo(email: string): string | null {
  if (!email.trim()) return 'Escribe tu correo electrónico.'
  return CORREO_VALIDO.test(email.trim()) ? null : 'Correo electrónico inválido.'
}

/** El texto rojo que va debajo de un campo. */
function AvisoCampo({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-[13px] leading-5 text-error">
      {children}
    </p>
  )
}

function Campo({ etiqueta, ayuda, aviso, invalido, extra, className, ...resto }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string; aviso?: string | null; invalido?: boolean; extra?: ReactNode }) {
  const id = useId()
  const idNota = `${id}-nota`
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">{etiqueta}</label>
      <div className="relative">
        <input
          id={id}
          placeholder={etiqueta}
          aria-invalid={invalido || undefined}
          aria-describedby={aviso || ayuda ? idNota : undefined}
          {...resto}
          className={unir(
            'h-11 w-full border px-3.5 text-[15px] text-[#111] shadow-[0_1px_2px_#00000008] placeholder:text-[#a1a1aa] transition-colors focus:outline-none focus-visible:outline-none',
            /* Con error: borde rojo fino y fondo rojo suave, sin cambiar al pasar o enfocar. */
            invalido ? 'border-error bg-error-container' : 'border-[#e4e4e7] bg-white hover:border-[#d4d4d8] focus:border-[#a1a1aa]',
            ESQUINA,
            className,
          )}
        />
        {extra}
      </div>
      {aviso ? <AvisoCampo id={idNota}>{aviso}</AvisoCampo> : ayuda && <p id={idNota} className="text-xs text-[#71717a]">{ayuda}</p>}
    </div>
  )
}

function CampoClave(props: { etiqueta: string; valor: string; onCambio: (v: string) => void; ayuda?: string; aviso?: string | null; invalido?: boolean; autoComplete: string; autoFocus?: boolean; requerido?: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <Campo
      etiqueta={props.etiqueta}
      type={ver ? 'text' : 'password'}
      value={props.valor}
      onChange={(e) => props.onCambio(e.target.value)}
      autoComplete={props.autoComplete}
      autoFocus={props.autoFocus}
      ayuda={props.ayuda}
      aviso={props.aviso}
      invalido={props.invalido}
      required={props.requerido ?? true}
      /* `::-ms-reveal` oculto: Edge pone su propio ojo y quedaban dos. */
      className="pr-12 [&::-ms-reveal]:hidden"
      extra={
        <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-[8px] p-2 text-[#a1a1aa] hover:bg-[#f4f4f5] hover:text-[#111]">
          {ver ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
    />
  )
}

/** El botón principal: negro como «Conoce Kooaly» de la landing. */
function BotonPrincipal({ cargando, children, className }: { cargando?: boolean; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      disabled={cargando}
      className={unir(
        'flex h-11 w-full items-center justify-center gap-2 border border-[#111] bg-[#111] text-[14px] font-bold text-white transition-colors hover:border-[#333] hover:bg-[#333] disabled:opacity-60',
        ESQUINA,
        className,
      )}
    >
      {cargando && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  )
}

/**
 * El fallo que devolvió la API, puesto en el campo que corresponde.
 *
 * Un 400 de la API trae el mensaje de la regla que no se cumplió («Correo
 * inválido», «La contraseña necesita…»): se busca de qué campo habla para
 * pintarlo a él. Lo demás —sin conexión, 429, 500— no es de ningún campo.
 */
function falloDeApi<C extends string>(problema: unknown, pistas: Partial<Record<C, RegExp>>): Fallo<C> {
  const mensaje = mensajeAmable(problema)
  if (problema instanceof ErrorApi && (problema.estado === 400 || problema.estado === 409)) {
    for (const [campo, pista] of Object.entries(pistas) as [C, RegExp][]) {
      if (pista.test(mensaje)) return { campos: { [campo]: mensaje } as Partial<Record<C, string>> }
    }
  }
  return { general: mensaje }
}

const ENLACE = 'font-semibold text-[#111] underline decoration-[#111]/30 underline-offset-2 hover:decoration-[#111]'
const destinoDe = (rol: string) => (rol === 'cliente' ? '/' : '/equipo')

/** A dónde volver tras ingresar: solo rutas internas, nunca otro sitio. */
function useVolver() {
  const [parametros] = useSearchParams()
  const volver = parametros.get('volver')
  return volver && /^\/(?![/\\])/.test(volver) ? volver : null
}

/** Ingreso con Google compartido por las pantallas de ingreso y registro. */
function useGoogle(alError: (mensaje: string) => void) {
  const { ingresarConGoogle } = useSesion()
  const navegar = useNavigate()
  const volver = useVolver()
  const [ocupado, setOcupado] = useState(false)
  const continuar = (token: string) => {
    setOcupado(true)
    ingresarConGoogle(token)
      .then((u) => navegar(volver ?? destinoDe(u.rol), { replace: true }))
      .catch((e: unknown) => alError(mensajeAmable(e)))
      .finally(() => setOcupado(false))
  }
  return { continuar, ocupado }
}

const PIE_INGRESO = (
  <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#71717a]">
    <Lock size={13} className="shrink-0" />
    <span>
      Acceso seguro para administrar <span className="font-semibold text-[#111]">tu institución</span>.
    </span>
  </p>
)

/** Título de la pestaña mientras la pantalla está abierta; al salir vuelve el anterior. */
function useTitulo(titulo: string) {
  useEffect(() => {
    const anterior = document.title
    document.title = titulo
    return () => {
      document.title = anterior
    }
  }, [titulo])
}

export function Ingresar() {
  const { usuario, ingresar } = useSesion()
  const navegar = useNavigate()
  const volver = useVolver()
  const [paso, setPaso] = useState<'correo' | 'clave'>('correo')
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [fallo, setFallo] = useState<Fallo<'email' | 'clave'> | null>(null)
  const [enviando, setEnviando] = useState(false)
  const google = useGoogle((mensaje) => setFallo({ general: mensaje }))
  const formulario = useRef<HTMLFormElement>(null)
  useTitulo('Login')
  // Cuando se despliega la contraseña, el foco pasa a ella sin esperar al final de la animación.
  useEffect(() => {
    if (paso !== 'clave') return
    const t = window.setTimeout(() => formulario.current?.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')?.focus(), 60)
    return () => window.clearTimeout(t)
  }, [paso])
  if (usuario) return <Navigate to={volver ?? destinoDe(usuario.rol)} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setFallo(null)
    const malCorreo = errorDeCorreo(email)
    if (malCorreo) {
      setFallo({ campos: { email: malCorreo } })
      formulario.current?.querySelector<HTMLInputElement>('input[autocomplete="username"]')?.focus()
      return
    }
    if (paso === 'correo') {
      setPaso('clave')
      return
    }
    if (!contrasena) {
      setFallo({ campos: { clave: 'Escribe tu contraseña.' } })
      formulario.current?.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')?.focus()
      return
    }
    setEnviando(true)
    try {
      const u = await ingresar(email, contrasena)
      navegar(volver ?? destinoDe(u.rol), { replace: true })
    } catch (problema) {
      /* La API no dice cuál de los dos falló —decirlo revelaría qué correos
         tienen cuenta—, así que se pintan los dos y el mensaje va debajo de
         la contraseña. */
      setFallo(
        problema instanceof ErrorApi && problema.estado === 401
          ? { campos: { email: true, clave: true }, general: problema.message }
          : falloDeApi(problema, { email: /correo/i }),
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco titulo="Iniciar sesión" pie={PIE_INGRESO}>
      <BotonGoogle alObtener={google.continuar} ocupado={google.ocupado} />
      {/* `noValidate`: los errores se muestran en el propio campo y no en el
          globo del navegador, que cada uno pinta a su manera. */}
      <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col">
        <Campo
          etiqueta="Correo electrónico"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setFallo((f) => trasEditar(f, 'email'))
          }}
          autoComplete="username"
          required
          autoFocus
          {...verCampo(fallo, 'email', paso === 'correo')}
        />
        {/* La contraseña se despliega debajo del correo: la fila crece de 0 a su
            alto y el contenido baja y aparece, así el botón se desliza en vez de saltar. */}
        <div
          className={unir(
            'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',
            paso === 'clave' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )}
          inert={paso !== 'clave'}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={unir(
                'flex flex-col gap-3 pt-4 transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',
                paso === 'clave' ? 'translate-y-0' : '-translate-y-3',
              )}
            >
              <CampoClave
                etiqueta="Contraseña"
                valor={contrasena}
                onCambio={(v) => {
                  setContrasena(v)
                  setFallo((f) => trasEditar(f, 'clave'))
                }}
                autoComplete="current-password"
                requerido={paso === 'clave'}
                {...verCampo(fallo, 'clave', paso === 'clave')}
              />
              <Link to="/olvide" className="w-fit text-sm text-[#71717a] hover:text-[#111]">¿Olvidaste tu contraseña?</Link>
            </div>
          </div>
        </div>
        <BotonPrincipal cargando={enviando} className="mt-5">{paso === 'correo' ? 'Continuar' : 'Ingresar'}</BotonPrincipal>
      </form>
      <p className="mt-5 text-center text-sm text-[#71717a]">
        ¿No tienes una cuenta? <Link to="/registro" className={ENLACE}>Crea tu cuenta</Link>
      </p>
    </Marco>
  )
}

type CampoRegistro = 'nombre' | 'email' | 'telefono' | 'contrasena' | 'acepta'

export function Registro() {
  const { usuario, registrar } = useSesion()
  const navegar = useNavigate()
  const [datos, setDatos] = useState({ nombre: '', email: '', telefono: '', contrasena: '' })
  const [acepta, setAcepta] = useState(false)
  const [fallo, setFallo] = useState<Fallo<CampoRegistro> | null>(null)
  const [enviando, setEnviando] = useState(false)
  const google = useGoogle((mensaje) => setFallo({ general: mensaje }))
  useTitulo('Crear cuenta')
  if (usuario) return <Navigate to={destinoDe(usuario.rol)} replace />
  const cambiar = (k: keyof typeof datos) => (e: { target: { value: string } }) => {
    setDatos({ ...datos, [k]: e.target.value })
    setFallo((f) => trasEditar(f, k))
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    /* Todo lo que falta se marca de una vez, no un campo por intento. */
    const campos: Partial<Record<CampoRegistro, string>> = {}
    if (datos.nombre.trim().length < 3) campos.nombre = datos.nombre.trim() ? 'Escribe tu nombre completo.' : 'Escribe tu nombre y apellidos.'
    const malCorreo = errorDeCorreo(datos.email)
    if (malCorreo) campos.email = malCorreo
    if (datos.telefono.trim() && !TELEFONO_VALIDO.test(datos.telefono.trim())) campos.telefono = 'Teléfono inválido.'
    if (!CLAVE_VALIDA.test(datos.contrasena)) campos.contrasena = MENSAJE_CLAVE
    if (!acepta) campos.acepta = 'Para crear la cuenta acepta los términos y la política de privacidad.'
    if (Object.keys(campos).length) return setFallo({ campos })
    setEnviando(true)
    setFallo(null)
    try {
      await registrar({ ...datos, telefono: datos.telefono.trim() || undefined })
      navegar('/', { replace: true })
    } catch (problema) {
      setFallo(falloDeApi(problema, { email: /correo/i, contrasena: /contraseña/i, telefono: /tel[eé]fono/i, nombre: /nombre/i }))
    } finally {
      setEnviando(false)
    }
  }
  const aceptaVista = verCampo(fallo, 'acepta', true)

  return (
    <Marco
      titulo="Crea tu cuenta"
      pie={
        <p className="text-center text-xs text-[#71717a]">
          Al continuar con Google o crear tu cuenta aceptas los{' '}
          <a href={`${LANDING}/terminos-y-condiciones`} target="_blank" rel="noreferrer" className={ENLACE}>términos</a> y la{' '}
          <a href={`${LANDING}/politica-de-privacidad`} target="_blank" rel="noreferrer" className={ENLACE}>política de privacidad</a>.
        </p>
      }
    >
      <BotonGoogle alObtener={google.continuar} ocupado={google.ocupado} />
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Campo etiqueta="Nombre y apellidos" value={datos.nombre} onChange={cambiar('nombre')} autoComplete="name" required minLength={3} autoFocus {...verCampo(fallo, 'nombre')} />
        <Campo etiqueta="Correo electrónico" type="email" value={datos.email} onChange={cambiar('email')} autoComplete="email" required {...verCampo(fallo, 'email')} />
        <Campo etiqueta="Celular o WhatsApp (opcional)" type="tel" value={datos.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="+51 999 999 999" {...verCampo(fallo, 'telefono')} />
        <CampoClave
          etiqueta="Contraseña"
          valor={datos.contrasena}
          onCambio={(v) => {
            setDatos({ ...datos, contrasena: v })
            setFallo((f) => trasEditar(f, 'contrasena'))
          }}
          autoComplete="new-password"
          ayuda="Al menos 10 caracteres, con letras y números."
          {...verCampo(fallo, 'contrasena')}
        />
        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2.5 text-sm text-[#52525b]">
            <input
              type="checkbox"
              checked={acepta}
              onChange={(e) => {
                setAcepta(e.target.checked)
                setFallo((f) => trasEditar(f, 'acepta'))
              }}
              aria-invalid={aceptaVista.invalido || undefined}
              className={unir('mt-0.5 h-4 w-4 accent-[#111]', aceptaVista.invalido && 'outline outline-1 outline-offset-1 outline-error')}
            />
            <span>Acepto los términos y condiciones y la política de privacidad.</span>
          </label>
          {aceptaVista.aviso && <AvisoCampo>{aceptaVista.aviso}</AvisoCampo>}
        </div>
        <BotonPrincipal cargando={enviando} className="mt-1">Crear cuenta</BotonPrincipal>
      </form>
      <p className="mt-5 text-center text-sm text-[#71717a]">
        ¿Ya tienes cuenta? <Link to="/ingresar" className={ENLACE}>Inicia sesión</Link>
      </p>
    </Marco>
  )
}

export function Olvide() {
  useTitulo('Recuperar contraseña')
  const [email, setEmail] = useState('')
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState<Fallo<'email'> | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const malCorreo = errorDeCorreo(email)
    if (malCorreo) return setFallo({ campos: { email: malCorreo } })
    setEnviando(true)
    setFallo(null)
    try {
      await api('/auth/olvide', 'POST', { email })
      setListo(true)
    } catch (problema) {
      setFallo(falloDeApi(problema, { email: /correo/i }))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco titulo="Recupera tu contraseña">
      {listo ? (
        <div className="flex flex-col gap-5">
          <p className={unir('flex items-start gap-3 border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3.5 text-sm text-[#166534]', ESQUINA)}>
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            Si {email} tiene una cuenta en Kooaly, te llegará un enlace en unos minutos. Vence en 30 minutos.
          </p>
          <Link to="/ingresar" className={unir(ENLACE, 'w-fit text-sm')}>Volver a iniciar sesión</Link>
        </div>
      ) : (
        <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
          <p className="-mt-4 mb-1 text-sm text-[#71717a]">Te enviaremos un enlace para elegir una nueva.</p>
          <Campo
            etiqueta="Correo electrónico"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setFallo((f) => trasEditar(f, 'email'))
            }}
            autoComplete="email"
            required
            autoFocus
            {...verCampo(fallo, 'email', true)}
          />
          <BotonPrincipal cargando={enviando} className="mt-1">Enviar enlace</BotonPrincipal>
          <Link to="/ingresar" className="mx-auto mt-1 text-sm text-[#71717a] hover:text-[#111]">Volver a iniciar sesión</Link>
        </form>
      )}
    </Marco>
  )
}

export function Restablecer() {
  useTitulo('Nueva contraseña')
  const [parametros] = useSearchParams()
  const token = parametros.get('token') ?? ''
  const [contrasena, setContrasena] = useState('')
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState<Fallo<'contrasena'> | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!CLAVE_VALIDA.test(contrasena)) return setFallo({ campos: { contrasena: MENSAJE_CLAVE } })
    setEnviando(true)
    setFallo(null)
    try {
      await api('/auth/restablecer', 'POST', { token, contrasena })
      setListo(true)
    } catch (problema) {
      setFallo(falloDeApi(problema, { contrasena: /contraseña/i }))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Marco titulo="Elige una contraseña nueva">
      {listo ? (
        <div className="flex flex-col gap-5">
          <p className="flex items-center gap-2 text-sm text-[#166534]">
            <CheckCircle2 size={18} /> Listo, tu contraseña cambió.
          </p>
          <Link to="/ingresar" className={unir(ENLACE, 'w-fit text-sm')}>Iniciar sesión</Link>
        </div>
      ) : !token ? (
        <div className="flex flex-col gap-5">
          <AvisoCampo>El enlace está incompleto. Pide uno nuevo desde «¿Olvidaste tu contraseña?».</AvisoCampo>
          <Link to="/olvide" className={unir(ENLACE, 'w-fit text-sm')}>Pedir un enlace nuevo</Link>
        </div>
      ) : (
        <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
          <CampoClave
            etiqueta="Contraseña nueva"
            valor={contrasena}
            onCambio={(v) => {
              setContrasena(v)
              setFallo((f) => trasEditar(f, 'contrasena'))
            }}
            autoComplete="new-password"
            ayuda="Al menos 10 caracteres, con letras y números."
            autoFocus
            {...verCampo(fallo, 'contrasena', true)}
          />
          <BotonPrincipal cargando={enviando} className="mt-1">Guardar contraseña</BotonPrincipal>
        </form>
      )}
    </Marco>
  )
}
