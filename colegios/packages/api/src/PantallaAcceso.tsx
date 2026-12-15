import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { DotLottieReact, setWasmUrl } from '@lottiefiles/dotlottie-react'
import urlMotorLottie from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { prepararDesafioDeAcceso } from './cliente'
import { ErrorApi } from './errores'
import { useSesion } from './sesion'
import { AccesoExterno } from './AccesoExterno'
import { Girador, VeloDeAcceso, useEsperaLarga } from './Cargando'
import { destinoTrasAcceso, esAccesoCentral, urlDeAcceso } from './portales'
import { useTemaOscuro } from './institucion/useTemaOscuro'
import { AvisoDeCampo, colorDeCampo, errorDeCorreo, trasEditar, verCampo, type Fallo } from './FalloDeCampo'

/* El reproductor descarga su motor (WebAssembly) de jsDelivr o unpkg si no
   se le dice otra cosa. La CSP de los portales solo deja conectar con el
   propio portal, la API y la pasarela —y un colegio puede tener esos CDN
   bloqueados—, así que la animación quedaba en blanco: se sirve la copia que
   ya trae el paquete, desde el mismo portal. */
setWasmUrl(urlMotorLottie)

const MARCA_KOOALY_NEGRA = new URL('../assets/kooaly-sidebar-horizontal-negro.png', import.meta.url).href
const MARCA_KOOALY_BLANCA = new URL('../assets/kooaly-sidebar-horizontal-blanco.png', import.meta.url).href
const ANIMACION_BIENVENIDA = new URL('./assets/Welcome.lottie', import.meta.url).href
const ROTULO_APRENDE = new URL('./assets/aprende.svg', import.meta.url).href
const ROTULO_EN_VIVO = new URL('./assets/en-vivo.svg', import.meta.url).href

/**
 * Direcciones de las páginas legales y de ayuda.
 *
 * El pie usa las páginas legales de la landing. Las props permiten
 * sustituir esos enlaces por los acordados con cada institución.
 */
export interface EnlacesDelPie {
  ayuda?: string
  terminos?: string
  privacidad?: string
}

/**
 * Puerta de entrada única: los portales redirigen a la sede central.
 *
 * Una sola porque el formulario es el mismo y el sistema de diseño también.
 * Cuatro copias divergirían en cuanto alguien tocara una.
 *
 * Dos decisiones que conviene tener presentes:
 *
 *  · **Solo entra, no registra.** Las cuentas las crea administración, así que
 *    no hay «crear cuenta»: ofrecerlo llevaría a una pantalla que no existe.
 *
 *  · **Correo y contraseña en un solo paso.** El diseño de referencia pide el
 *    correo primero y la contraseña después, pero ese segundo paso obliga a
 *    que el servidor diga si el correo está registrado, y eso es justo lo que
 *    permite averiguar quién tiene cuenta en el colegio probando direcciones.
 */
export function PantallaAcceso(props: { enlaces?: EnlacesDelPie }) {
  if (!esAccesoCentral()) {
    window.location.replace(urlDeAcceso())
    return <VeloDeAcceso />
  }
  return <FormularioAcceso {...props} />
}

function FormularioAcceso({ enlaces }: { enlaces?: EnlacesDelPie }) {
  const { entrar, verificarMfa, usuario, comprobando } = useSesion()
  const navegar = useNavigate()
  const ubicacion = useLocation()

  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [desafioMfa, setDesafioMfa] = useState<string | null>(null)
  const [codigoMfa, setCodigoMfa] = useState('')
  const [fallo, setFallo] = useState<Fallo<'email' | 'clave' | 'codigo'> | null>(null)

  const [enviando, setEnviando] = useState(false)

  /* La verificación anti-bots se resuelve mientras la persona escribe: al
     pulsar «Continuar» ya está lista y no suma espera. */
  useEffect(() => prepararDesafioDeAcceso(), [])

  /*
   * Enseñar la contraseña mientras se escribe.
   *
   * No es un adorno: escribir a ciegas es la causa corriente de no poder
   * entrar, y aquí más que en otros sitios —muchas familias entran desde el
   * móvil, donde el teclado tapa media pantalla, y las contraseñas que reparte
   * administración son largas y no se recuerdan—. Sin poder mirarla, el
   * segundo intento es igual de ciego que el primero.
   *
   * Arranca oculta: lo normal es teclear de memoria, y quien necesite
   * comprobar lo pide.
   */
  const [verClave, setVerClave] = useState(false)

  const idEmail = useId()
  const idClave = useId()
  const refEmail = useRef<HTMLInputElement>(null)
  const refClave = useRef<HTMLInputElement>(null)
  const refCodigo = useRef<HTMLInputElement>(null)

  /*
   * Los campos que rellenó el navegador con una cuenta guardada.
   *
   * Chrome muestra la contraseña autocompletada pero no se la entrega a la
   * página hasta que la persona toca algo: el estado sigue vacío aunque el
   * campo se vea lleno. Sin esto, el botón aparecería apagado justo cuando
   * todo está listo para entrar. Se mira un rato al cargar, que es cuando el
   * navegador rellena.
   */
  const [autorrelleno, setAutorrelleno] = useState({ email: false, clave: false })
  useEffect(() => {
    const leer = () =>
      setAutorrelleno(previo => {
        const ahora = {
          email: estaAutocompletado(refEmail.current),
          clave: estaAutocompletado(refClave.current),
        }
        return ahora.email === previo.email && ahora.clave === previo.clave ? previo : ahora
      })
    const reloj = window.setInterval(leer, 200)
    const fin = window.setTimeout(() => window.clearInterval(reloj), 3000)
    return () => {
      window.clearInterval(reloj)
      window.clearTimeout(fin)
    }
  }, [desafioMfa])

  /* Sin lo necesario el botón se ve apagado. No se le pone `disabled`: así
     sigue enfocable y, si se pulsa, lleva al campo que falta en vez de no
     hacer nada; y no queda bloqueado si el navegador rellenó sin avisar. */
  const incompleto = desafioMfa
    ? codigoMfa.length !== 6
    : !(email.trim() || autorrelleno.email) || !(contrasena || autorrelleno.clave)

  /* A dónde iba quien acabó aquí. Lo guarda el guardián al redirigir, de modo
     que entrar devuelve a la pantalla que se pidió y no siempre al inicio. */
  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? '/home'

  /*
   * Con sesión no hay nada que pedir: si alguien llega a /login ya dentro
   * —una pestaña vieja, el botón de atrás, o el instante siguiente a entrar—
   * se le manda a su sitio.
   *
   * Cuando el sitio es otro portal, el salto es una carga de aplicación
   * entera: otro origen, otro paquete, otra comprobación de sesión. Ese tramo
   * dura segundos y antes se pasaba en blanco, porque aquí se devolvía `null`
   * mientras el navegador se iba. El velo lo cubre: la pantalla dice quién
   * entró y que el portal está en camino, en vez de apagarse.
   */
  if (!comprobando && usuario) {
    const otroPortal = destinoTrasAcceso(usuario.roles)
    if (otroPortal) {
      window.location.replace(otroPortal)
      return <VeloDeAcceso nombre={nombreDePila(usuario.nombres)} />
    }
    return <Navigate to={destino} replace />
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    /* Del campo y no del estado: tras pulsar, el navegador ya entregó lo que
       había autocompletado, aunque nunca haya avisado con un cambio. */
    const correo = (refEmail.current?.value ?? email).trim()
    const clave = refClave.current?.value ?? contrasena
    const malCorreo = errorDeCorreo(correo)
    if (malCorreo || !clave) {
      setFallo({ campos: malCorreo ? { email: malCorreo } : { clave: 'Escribe tu contraseña.' } })
      ;(malCorreo ? refEmail : refClave).current?.focus()
      return
    }
    setEnviando(true)
    setFallo(null)
    try {
      const quien = await entrar(correo, clave)
      if ('requiereMfa' in quien) {
        setDesafioMfa(quien.desafioId)
        setCodigoMfa('')
        setEnviando(false)
        return
      }

      /*
       * Cada rol tiene su portal y son aplicaciones distintas, así que entrar
       * en el que no toca no puede quedarse en un aviso: se lleva a la persona
       * al suyo. Va con `window.location` y no con el enrutador porque el
       * destino es otro origen; la sesión viaja igual, porque la cookie de
       * refresco es del servidor y no del portal.
       */
      const otroPortal = destinoTrasAcceso(quien.roles)
      if (otroPortal) {
        window.location.replace(otroPortal)
        return
      }

      navegar(destino, { replace: true })
    } catch (problema: unknown) {
      /* El servidor no dice cuál de los dos falló —decirlo revelaría qué
         correos tienen cuenta—, así que se pintan los dos y el mensaje va
         debajo de la contraseña. */
      setFallo(
        problema instanceof ErrorApi && problema.codigo === 'NO_AUTORIZADO'
          ? { campos: { email: true, clave: true }, general: problema.message }
          : { general: mensajeDeFallo(problema, 'No se pudo iniciar sesión') },
      )
      /* Solo al fallar: si salió bien, la pantalla se va y devolver el
         formulario a su estado normal lo dejaría parpadear antes de irse. */
      setEnviando(false)
    }
  }

  async function confirmarMfa(evento: FormEvent) {
    evento.preventDefault()
    if (!desafioMfa) return
    if (codigoMfa.length !== 6) {
      setFallo({ campos: { codigo: 'Escribe los 6 dígitos del código.' } })
      refCodigo.current?.focus()
      return
    }
    setEnviando(true)
    setFallo(null)
    try {
      const quien = await verificarMfa(desafioMfa, codigoMfa)
      const otroPortal = destinoTrasAcceso(quien.roles)
      if (otroPortal) {
        window.location.replace(otroPortal)
        return
      }
      navegar(destino, { replace: true })
    } catch (problema: unknown) {
      setFallo(
        problema instanceof ErrorApi && problema.codigo === 'NO_AUTORIZADO'
          ? { campos: { codigo: problema.message } }
          : { general: mensajeDeFallo(problema, 'No se pudo verificar el código') },
      )
      setEnviando(false)
    }
  }

  const vistaEmail = verCampo(fallo, 'email')
  const vistaClave = verCampo(fallo, 'clave', true)
  const vistaCodigo = verCampo(fallo, 'codigo', true)

  return (
    <MarcoAcceso enlaces={enlaces}>
      <h1 className="text-[30px] font-semibold leading-8 text-on-surface">Iniciar Sesión</h1>

      {/* `noValidate`: los errores se muestran en el propio campo y no en el
          globo del navegador, que cada uno pinta a su manera. */}
      <form onSubmit={desafioMfa ? confirmarMfa : enviar} noValidate className="flex flex-col gap-4 pt-6">
        {desafioMfa ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-sm leading-5 text-on-surface-variant">
              Enviamos un código de seis dígitos a tu correo. Es necesario para proteger las
              cuentas de docentes y administración.
            </p>
            <label htmlFor="codigo-mfa" className="text-sm font-medium leading-5 text-on-surface">
              Código de verificación
            </label>
            <input
              ref={refCodigo}
              id="codigo-mfa"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              autoFocus
              disabled={enviando}
              value={codigoMfa}
              onChange={e => {
                setCodigoMfa(e.target.value.replace(/\D/g, '').slice(0, 6))
                setFallo(f => trasEditar(f, 'codigo'))
              }}
              placeholder="000000"
              aria-invalid={vistaCodigo.invalido || undefined}
              aria-describedby={vistaCodigo.aviso ? 'codigo-mfa-aviso' : undefined}
              className={`h-11 w-full rounded-[7px] border px-3 text-center font-mono text-lg tracking-[0.35em] text-on-surface shadow-xs outline-none placeholder:tracking-[0.35em] placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(vistaCodigo.invalido)}`}
            />
            {vistaCodigo.aviso && <AvisoDeCampo id="codigo-mfa-aviso">{vistaCodigo.aviso}</AvisoDeCampo>}
          </div>
        ) : (
          <>
        <div className="flex flex-col gap-2.5">
          <label htmlFor={idEmail} className="text-sm font-medium leading-5 text-on-surface">
            Correo electrónico
          </label>
          <input
            ref={refEmail}
            id={idEmail}
            type="email"
            autoComplete="username"
            required
            autoFocus
            /* Los campos se bloquean junto con el botón: editarlos mientras la
               petición viaja no cambia lo que ya se envió, y deja el
               formulario diciendo una cosa y el servidor comprobando otra. */
            disabled={enviando}
            value={email}
            onChange={e => {
              setEmail(e.target.value)
              setAutorrelleno(a => (a.email ? { ...a, email: false } : a))
              setFallo(f => trasEditar(f, 'email'))
            }}
            placeholder="correo@kooaly.edu.pe"
            aria-invalid={vistaEmail.invalido || undefined}
            aria-describedby={vistaEmail.aviso ? `${idEmail}-aviso` : undefined}
            className={`h-9 w-full rounded-[7px] border px-3 text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(vistaEmail.invalido)}`}
          />
          {vistaEmail.aviso && <AvisoDeCampo id={`${idEmail}-aviso`}>{vistaEmail.aviso}</AvisoDeCampo>}
        </div>

        <div className="flex flex-col gap-2.5">
          <label htmlFor={idClave} className="text-sm font-medium leading-5 text-on-surface">
            Contraseña
          </label>
          {/* El ojo va dentro del campo, así que el envoltorio es quien
              posiciona: `relative` aquí y `absolute` en el botón. */}
          <div className="relative">
            <input
              ref={refClave}
              id={idClave}
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={enviando}
              value={contrasena}
              onChange={e => {
                setContrasena(e.target.value)
                setAutorrelleno(a => (a.clave ? { ...a, clave: false } : a))
                setFallo(f => trasEditar(f, 'clave'))
              }}
              placeholder="Tu contraseña"
              aria-invalid={vistaClave.invalido || undefined}
              aria-describedby={vistaClave.aviso ? `${idClave}-aviso` : undefined}
              /* `pr-10` reserva el sitio del botón: sin él, una contraseña
                 larga se mete por debajo del ojo y no se lee justo lo que se
                 quería mirar. */
              className={`h-9 w-full rounded-[7px] border pl-3 pr-10 [&::-ms-reveal]:hidden text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 disabled:opacity-60 ${colorDeCampo(vistaClave.invalido)}`}
            />

            <button
              /* `type="button"` no es opcional: dentro de un formulario, un
                 botón sin tipo envía, y pulsar el ojo intentaría entrar. */
              type="button"
              onClick={() => setVerClave(v => !v)}
              disabled={enviando}
              /* El rótulo dice qué hace el botón, no en qué estado está: es lo
                 que necesita oír quien no ve el icono antes de pulsarlo. */
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              title={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-[7px] text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              {verClave ? <IconoOjoTachado /> : <IconoOjo />}
            </button>
          </div>
          {vistaClave.aviso && <AvisoDeCampo id={`${idClave}-aviso`}>{vistaClave.aviso}</AvisoDeCampo>}
        </div>
          </>
        )}

        <button
          type="submit"
          disabled={enviando}
          aria-disabled={!enviando && incompleto}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-sm font-medium leading-5 text-on-action outline-none transition-[background-color,opacity] focus-visible:ring-2 focus-visible:ring-primary enabled:not-aria-disabled:hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {enviando && <Girador className="border-on-action/40 border-t-on-action" />}
          {enviando ? (desafioMfa ? 'Verificando…' : 'Entrando…') : desafioMfa ? 'Verificar código' : 'Continuar'}
        </button>

        {enviando && <AvisoDeEspera />}
      </form>

      {!desafioMfa && <AccesoExterno deshabilitado={enviando} />}

      {!desafioMfa && <p className="pt-6 text-center text-sm leading-5 text-on-surface-variant">
        ¿Olvidaste tu contraseña?{' '}
        <Link
          to="/recuperar"
          className="font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
        >
          Recupérala aquí
        </Link>
      </p>}
    </MarcoAcceso>
  )
}

/*
 * Los dos ojos.
 *
 * Van dibujados aquí y no traídos de `lucide-react` porque este paquete no
 * depende de ella —los logos de Google y Apple están igual, unas líneas más
 * allá—. Los trazos son los de `eye` y `eye-off` de Lucide, para que el par
 * case con los iconos del resto del portal, donde sí está instalada.
 */

/** Marco común: 16px, trazo de 1.75 y color heredado del botón. */
function MarcoDeIcono({ children }: { children: React.ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      {children}
    </svg>
  )
}

/** Oculta: el ojo abierto invita a mirar. */
function IconoOjo() {
  return (
    <MarcoDeIcono>
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </MarcoDeIcono>
  )
}

/** Visible: el ojo tachado invita a volver a taparla. */
function IconoOjoTachado() {
  return (
    <MarcoDeIcono>
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </MarcoDeIcono>
  )
}

/** Lo que se dice cuando el fallo no es de ningún campo. */
function mensajeDeFallo(problema: unknown, porDefecto: string): string {
  if (!(problema instanceof ErrorApi)) return porDefecto
  return problema.codigo === 'SIN_CONEXION'
    ? '¡Tenemos problemas de conexión! Vuelve a intentarlo más tarde.'
    : problema.message
}

/** El nombre de pila, que es con lo que saluda el velo. */
function nombreDePila(nombres: string): string | undefined {
  return nombres.trim().split(/\s+/)[0] || undefined
}

/**
 * «Esto está tardando», debajo del botón.
 *
 * Aparece a los cinco segundos y no antes: en el caso corriente el servidor
 * contesta en menos de uno, y soltar el aviso siempre solo enseñaría a
 * ignorarlo.
 *
 * Cinco segundos es mucho para una comprobación de credenciales, y cuando
 * ocurre suele ser por lo mismo: media clase entrando a la vez a primera hora.
 * El servidor verifica cada contraseña con Argon2, que gasta CPU a propósito
 * para que no se puedan probar contraseñas en masa, así que las peticiones
 * hacen cola. Lo único accionable es no volver a pulsar, y eso es lo que
 * dice.
 */
function AvisoDeEspera() {
  /* El temporizador arranca al montar, y este componente se monta justo al
     enviar: por eso los cinco segundos se cuentan desde la pulsación y no
     desde que se abrió la página. */
  const largo = useEsperaLarga(5000)

  if (!largo) return null

  return (
    <p role="status" className="text-center text-xs font-normal leading-4 text-on-surface-variant">
      Está tardando más de lo normal. No vuelvas a pulsar: seguimos entrando.
    </p>
  )
}

/**
 * ¿Lo rellenó el navegador? `:autofill` es el estándar; Safari y los Chrome
 * anteriores solo conocen el prefijo, y un selector desconocido lanza.
 */
function estaAutocompletado(campo: HTMLInputElement | null): boolean {
  if (!campo) return false
  for (const selector of [':autofill', ':-webkit-autofill']) {
    try {
      if (campo.matches(selector)) return true
    } catch {
      /* Este navegador no conoce el selector: se prueba el siguiente. */
    }
  }
  return false
}

/**
 * El marco de las pantallas de acceso: panel del formulario y panel de marca.
 *
 * Separado del formulario porque lo comparten el acceso y la recuperación de
 * contraseña: si el marco viviera dentro de uno, el otro tendría que copiarlo
 * y las dos pantallas se separarían en cuanto alguien tocara una.
 *
 * Sigue el tema del portal. El panel es negro en oscuro porque el fondo de
 * página lo es; con colores fijos, quien tuviera el tema claro vería una
 * pantalla oscura en medio de una aplicación clara.
 */
export function MarcoAcceso({
  enlaces,
  children,
}: {
  enlaces?: EnlacesDelPie
  children: React.ReactNode
}) {
  const oscuro = useTemaOscuro()
  /* El acceso es uno para todos los roles aunque lo sirva el portal de
     administración: la pestaña no debe decir «Portal Administrativo» a un
     alumno. Cada portal recupera su título al cargar después de entrar. */
  useEffect(() => {
    const anterior = document.title
    document.title = 'Plataforma de Kooaly'
    return () => {
      document.title = anterior
    }
  }, [])

  return (
    /* `isolate` abre un contexto de apilamiento propio: el resplandor va
       detrás de todo el contenido, pero delante del fondo de la página. */
    <div className="relative isolate flex min-h-dvh bg-background">
      <ResplandorDeEsquinas />

      {/* La marca va en la esquina de la página y no sobre la columna del
          formulario, que en pantallas anchas se corre hacia el centro: así
          el formulario queda centrado en vertical y el logo no lo empuja. */}
      <header className="absolute left-6 top-6 z-10 lg:left-10 lg:top-8">
        <img
          src={oscuro ? MARCA_KOOALY_BLANCA : MARCA_KOOALY_NEGRA}
          alt="Kooaly Educación"
          className="h-8 w-auto max-w-[calc(100vw-3rem)] object-contain object-left sm:h-10"
        />
      </header>

      {/* ── Panel del formulario ────────────────────────────────── */}
      <div className="flex min-h-dvh w-full flex-col lg:w-1/2 lg:translate-x-[5.25rem] xl:translate-x-[7.25rem]">
        {/* En el teléfono el logo ocupa la parte de arriba: este hueco evita
            que el formulario se le monte encima. */}
        <div aria-hidden className="h-24 shrink-0 lg:hidden" />

        {/* En pantallas anchas, arriba el mismo alto que ocupa el pie: sin
            esto el formulario se centraba en lo que queda sobre el pie y
            quedaba 58 px por encima del centro de la pantalla. */}
        <div className="flex min-h-0 flex-1 items-center justify-center px-6 lg:pt-[7.25rem]">
          <div className="w-full max-w-[400px] px-4">{children}</div>
        </div>

        <PieDeAcceso enlaces={enlaces} />
      </div>

      {/* ── Composición de marca ────────────────────────────────────
          Comparte el mismo fondo de la página para que no aparezca un corte
          vertical. Los rótulos enmarcan la animación y siguen el tema.

          Cada rótulo es un SVG de 1000 × 1000, el mismo lienzo que la
          animación, con las letras dobladas sobre una circunferencia
          concentrica con su círculo azul. Por eso se superponen a todo el
          contenedor, sin medidas ni desplazamientos propios: la redondez de
          las letras es la del círculo, no una curva ajustada a ojo. */}
      <div
        aria-hidden
        className="hidden min-h-dvh w-1/2 -translate-x-[5.25rem] items-center justify-center px-10 py-16 lg:flex xl:-translate-x-[7.25rem] xl:px-16"
      >
        <div className="relative aspect-square w-full max-w-[600px]">
          <img
            src={ROTULO_APRENDE}
            alt=""
            className="absolute inset-0 z-0 h-full w-full brightness-0 dark:invert"
          />

          <div className="relative z-10 flex h-full w-full items-center justify-center">
            <DotLottieReact
              src={ANIMACION_BIENVENIDA}
              autoplay
              loop
              className="h-full w-full object-contain"
            />
          </div>

          <img
            src={ROTULO_EN_VIVO}
            alt=""
            className="absolute inset-0 z-0 h-full w-full brightness-0 dark:invert"
          />
        </div>
      </div>
    </div>
  )
}

/**
 * Un resplandor del azul del proyecto en dos esquinas opuestas —arriba a la
 * izquierda y abajo a la derecha—, apenas perceptible: le da profundidad al
 * fondo sin competir con el formulario. Más tenue en el tema claro, donde el
 * mismo azul pesa mucho más sobre blanco que sobre negro.
 */
function ResplandorDeEsquinas() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 [--brillo-abajo:10%] [--brillo-arriba:12%] dark:[--brillo-abajo:22%] dark:[--brillo-arriba:26%]"
      style={{
        backgroundImage: [
          'radial-gradient(ellipse 55% 65% at 0% 0%, color-mix(in srgb, var(--color-primary) var(--brillo-arriba), transparent), transparent 72%)',
          'radial-gradient(ellipse 55% 65% at 100% 100%, color-mix(in srgb, var(--color-primary) var(--brillo-abajo), transparent), transparent 72%)',
        ].join(', '),
      }}
    />
  )
}

/** Ayuda y textos legales, al pie del panel del formulario. */
function PieDeAcceso({ enlaces }: { enlaces?: EnlacesDelPie }) {
  const landing = import.meta.env?.VITE_LANDING_URL ??
    (import.meta.env?.MODE === 'development'
      ? `${window.location.protocol}//${window.location.hostname}:5177`
      : window.location.origin)
  const terminos = enlaces?.terminos ?? new URL('/terminos-y-condiciones', landing).href
  const privacidad = enlaces?.privacidad ?? new URL('/politica-de-privacidad', landing).href
  return (
    <footer className="shrink-0 px-6 pb-8">
      <div className="mx-auto flex max-w-[400px] flex-col items-center gap-6">
        {/* 12px sobre 16 de interlínea, peso normal: es lo que pide el
            diseño y no se hereda del cuerpo, que es mayor. */}
        <TextoDelPie url={enlaces?.ayuda} className="text-xs font-normal leading-4 text-on-surface">
          Necesito ayuda
        </TextoDelPie>

        {/*
          Tres líneas explícitas y no un párrafo que quiebre solo: dejándolo al
          navegador, el corte caía en medio de «Términos y Condiciones» y el
          enlace quedaba partido entre dos renglones. Interlínea igual al
          tamaño —12 sobre 12— para que las tres queden juntas.
        */}
        <div className="flex flex-col items-center gap-1 text-center text-xs font-normal leading-3 text-on-surface-variant">
          <span>Consulta nuestros</span>
          <span>
            <TextoDelPie url={terminos}>Términos y Condiciones</TextoDelPie> y nuestra
            política sobre
          </span>
          <span>
            <TextoDelPie url={privacidad}>Privacidad de Datos</TextoDelPie>.
          </span>
        </div>
      </div>
    </footer>
  )
}

/**
 * Un texto del pie: enlace si hay a dónde ir, y texto subrayado si no.
 *
 * Sin dirección se pinta como texto y no como enlace —ni cursor de mano ni
 * foco— para no prometer un clic que no lleva a ninguna parte.
 */
function TextoDelPie({
  url,
  className = 'text-on-surface-variant',
  children,
}: {
  url?: string
  className?: string
  children: React.ReactNode
}) {
  if (!url) {
    return <span className={`underline ${className}`}>{children}</span>
  }

  return (
    <a
      href={url}
      className={`underline outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary ${className}`}
    >
      {children}
    </a>
  )
}
