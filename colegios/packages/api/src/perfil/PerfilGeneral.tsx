import { SelectorFecha } from '../SelectorFecha'
import { useEffect, useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  Hash,
  Lock,
  Mail,
  MapPin,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useConsulta } from '../consulta'
import { api } from '../endpoints'
import { mensajeAmable } from '../errores'
import { Esqueleto, ZonaEsqueleto } from '../Esqueleto'
import { EstadoCarga } from '../EstadoCarga'
import type { MiPerfil, RedSocial, RedesSociales } from '../tipos'
import { LogoDiscord, LogoGithub, LogoInstagram, LogoLinkedin, LogoX } from './iconos-redes'
import { clavesCambiadas, useDestello } from '../destello'
import { APARTADO_PERFIL, TARJETA_INTERNA_PERFIL } from './contorno'

/* ────────────────────────────────────────────────────────────
   Pestaña «General» del perfil, la misma en los cuatro portales.
   Solo cambia un dato de la biografía: el alumno ve su nivel
   educativo; el docente, su especialidad; el apoderado, su
   ocupación; y administración, su tipo de cuenta. Administración
   no tiene ficha escolar: sin fecha de nacimiento ni dirección,
   lo suyo es la cuenta, y eso vive en la pestaña «Cuenta».

   Hay dos clases de datos y se distinguen a simple vista:
   - Lo que registra el colegio —nombre, apellido, código, grado
     o especialidad— va con candado: se cambia desde Cuentas.
   - Lo que la persona cuenta de sí misma —biografía, fecha de
     nacimiento, dirección y redes— se edita acá y se guarda con
     «Guardar cambios».
   ──────────────────────────────────────────────────────────── */

type Borrador = {
  biografia: string
  fechaNacimiento: string
  direccion: string
  distrito: string
  redes: Record<RedSocial, string>
}

const REDES: {
  red: RedSocial
  nombre: string
  descripcion: string
  /** Lo que va antes del usuario; sin prefijo no hay enlace que abrir. */
  prefijo: string | null
  enlace: ((usuario: string) => string) | null
  placeholder: string
  Logo: (p: { className?: string; size?: number }) => ReactNode
  /** Fondo de la ficha del logo y color del logo, en claro y en oscuro. */
  ficha: string
  logo: string
}[] = [
  {
    red: 'github',
    nombre: 'GitHub',
    descripcion: 'Tu usuario público en GitHub',
    prefijo: 'github.com/',
    enlace: u => `https://github.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoGithub,
    ficha: 'bg-[#181717]/[0.07] dark:bg-white/10',
    logo: 'text-[#181717] dark:text-white',
  },
  {
    red: 'linkedin',
    nombre: 'LinkedIn',
    descripcion: 'Tu perfil profesional',
    prefijo: 'linkedin.com/in/',
    enlace: u => `https://www.linkedin.com/in/${u}`,
    placeholder: 'tu-perfil',
    Logo: LogoLinkedin,
    ficha: 'bg-[#0A66C2]/10 dark:bg-[#0A66C2]/20',
    logo: 'text-[#0A66C2] dark:text-[#5B9BE6]',
  },
  {
    red: 'instagram',
    nombre: 'Instagram',
    descripcion: 'Tu cuenta de Instagram',
    prefijo: 'instagram.com/',
    enlace: u => `https://www.instagram.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoInstagram,
    ficha: 'bg-[#E1306C]/10 dark:bg-[#E1306C]/20',
    logo: 'text-[#E1306C] dark:text-[#F06292]',
  },
  {
    red: 'x',
    nombre: 'X',
    descripcion: 'Tu usuario en X',
    prefijo: 'x.com/',
    enlace: u => `https://x.com/${u}`,
    placeholder: 'tu-usuario',
    Logo: LogoX,
    ficha: 'bg-[#181717]/[0.07] dark:bg-white/10',
    logo: 'text-[#181717] dark:text-white',
  },
  {
    red: 'discord',
    nombre: 'Discord',
    descripcion: 'Tu usuario para conectar con la comunidad',
    prefijo: null,
    enlace: null,
    placeholder: 'tu-usuario o tu-usuario#0000',
    Logo: LogoDiscord,
    ficha: 'bg-[#5865F2]/10 dark:bg-[#5865F2]/20',
    logo: 'text-[#5865F2] dark:text-[#8B93F8]',
  },
]

/** Cada dato del perfil por separado: es la unidad que pasa por el esqueleto. */
function aCampos(perfil: MiPerfil) {
  return {
    nombres: perfil.nombres,
    apellidos: perfil.apellidos,
    codigo: perfil.codigo,
    nivelEducativo: perfil.nivelEducativo,
    especialidad: perfil.especialidad,
    ocupacion: perfil.ocupacion,
    distrito: perfil.distrito,
    pupilos: perfil.pupilos.map(p => `${p.id}:${p.nombre}:${p.grado ?? ''}:${p.parentesco}`).join('|'),
    biografia: perfil.biografia,
    fechaNacimiento: perfil.fechaNacimiento,
    direccion: perfil.direccion,
    github: perfil.redes.github,
    linkedin: perfil.redes.linkedin,
    instagram: perfil.redes.instagram,
    x: perfil.redes.x,
    discord: perfil.redes.discord,
  }
}
type Clave = keyof ReturnType<typeof aCampos>

/**
 * Lo nuevo del servidor sobre lo que se está escribiendo: un campo que la
 * persona no tocó toma el valor nuevo; uno que está editando se queda con lo
 * suyo, que es lo que va a guardar.
 */
function fusionar(actual: Borrador, base: Borrador, nuevo: Borrador): Borrador {
  const tomar = (a: string, b: string, n: string) => (a === b ? n : a)
  const redes = { ...actual.redes }
  for (const { red } of REDES)
    redes[red] = tomar(actual.redes[red], base.redes[red], nuevo.redes[red])
  return {
    biografia: tomar(actual.biografia, base.biografia, nuevo.biografia),
    fechaNacimiento: tomar(actual.fechaNacimiento, base.fechaNacimiento, nuevo.fechaNacimiento),
    direccion: tomar(actual.direccion, base.direccion, nuevo.direccion),
    distrito: tomar(actual.distrito, base.distrito, nuevo.distrito),
    redes,
  }
}

/** ¿Lo está editando? Distinto de lo último que confirmó el servidor. */
function editando(clave: Clave, borrador: Borrador, guardado: Borrador): boolean {
  if (clave === 'biografia' || clave === 'fechaNacimiento' || clave === 'direccion' || clave === 'distrito') {
    return borrador[clave] !== guardado[clave]
  }
  if (clave in borrador.redes) {
    const red = clave as RedSocial
    return borrador.redes[red] !== guardado.redes[red]
  }
  return false
}

/** Lo que devuelve el servidor, como lo edita el formulario: sin nulos. */
function aBorrador(perfil: MiPerfil): Borrador {
  return {
    biografia: perfil.biografia,
    fechaNacimiento: perfil.fechaNacimiento ?? '',
    direccion: perfil.direccion ?? '',
    distrito: perfil.distrito ?? '',
    redes: {
      github: perfil.redes.github ?? '',
      linkedin: perfil.redes.linkedin ?? '',
      instagram: perfil.redes.instagram ?? '',
      x: perfil.redes.x ?? '',
      discord: perfil.redes.discord ?? '',
    },
  }
}

const DOMINIO: Partial<Record<RedSocial, RegExp>> = {
  github: /^(?:https?:\/\/)?(?:www\.)?github\.com\//i,
  linkedin: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\//i,
  instagram: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i,
  x: /^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\//i,
}

/**
 * Quien pega la dirección entera —«https://github.com/ana»— se queda con el
 * usuario, que es lo que se guarda. El servidor hace lo mismo; hacerlo acá
 * al salir del campo es para que la persona vea lo que va a quedar.
 */
function usuarioDe(red: RedSocial, crudo: string) {
  let valor = crudo.trim()
  const dominio = DOMINIO[red]
  if (dominio) valor = valor.replace(dominio, '')
  valor = valor.replace(/^@/, '')
  return red === 'discord' ? valor : valor.replace(/[/?#].*$/, '')
}

type Papel = 'alumno' | 'docente' | 'apoderado' | 'admin'

export function PerfilGeneral({
  papel,
  tipoCuenta,
}: {
  papel: Papel
  /** Solo administración: qué cuenta es —dirección, administración, por módulos—. */
  tipoCuenta?: string
}) {
  const { datos, cargando, error, recargar } = useConsulta(senal => api.miPerfil(senal), [], {
    temas: ['personas'],
  })

  if (!datos) {
    return (
      <>
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="tu perfil" />
        {(cargando || !error) && <PerfilGeneralEsqueleto />}
      </>
    )
  }

  return <Formulario perfil={datos} papel={papel} tipoCuenta={tipoCuenta} />
}

function Formulario({
  perfil,
  papel,
  tipoCuenta,
}: {
  perfil: MiPerfil
  papel: Papel
  tipoCuenta?: string
}) {
  /* `guardado` es lo último que confirmó el servidor: contra eso se mide si
     hay cambios, y a eso vuelve el formulario al guardar. */
  const [guardado, setGuardado] = useState<Borrador>(() => aBorrador(perfil))
  const [borrador, setBorrador] = useState<Borrador>(guardado)
  const [dato, setDato] = useState<MiPerfil>(perfil)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  /* Llegó otra versión del servidor —administración corrigió algo desde
     Cuentas, o la misma persona desde otra pestaña—. Lo que no se está
     editando se pone al día y solo lo que cambió pasa un instante por el
     esqueleto; la página no se recarga. Se compara contra `dato`, que ya
     tiene lo que la persona misma guardó: su propio guardado no parpadea. */
  const { recientes, marcar } = useDestello<Clave>()
  const [perfilPrevio, setPerfilPrevio] = useState(perfil)
  if (perfil !== perfilPrevio) {
    setPerfilPrevio(perfil)
    const cambiadas = clavesCambiadas(aCampos(dato), aCampos(perfil))
    if (cambiadas.length > 0) {
      const nuevo = aBorrador(perfil)
      setDato(perfil)
      setGuardado(nuevo)
      setBorrador(b => fusionar(b, guardado, nuevo))
      marcar(cambiadas.filter(c => !editando(c, borrador, guardado)))
    }
  }
  /** ¿Este dato acaba de cambiar desde afuera? Entonces va en gris un instante. */
  const gris = (clave: Clave) => recientes.has(clave)

  /* El aviso de «guardado» es un acuse, no un estado: se va solo. */
  useEffect(() => {
    if (aviso?.tipo !== 'ok') return
    const t = setTimeout(() => setAviso(null), 3000)
    return () => clearTimeout(t)
  }, [aviso])

  const hayCambios = JSON.stringify(borrador) !== JSON.stringify(guardado)

  const cambiar = <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => {
    setBorrador(b => ({ ...b, [campo]: valor }))
    setAviso(null)
  }
  /* Sobre el estado previo y no sobre `borrador`: al pegar y salir del campo
     en seguida, el cierre todavía tendría el valor de antes de pegar. */
  const cambiarRed = (red: RedSocial, valor: string) => {
    setBorrador(b => ({ ...b, redes: { ...b.redes, [red]: valor } }))
    setAviso(null)
  }

  async function guardar() {
    setGuardando(true)
    try {
      const redes: RedesSociales = {}
      for (const { red } of REDES) {
        const valor = usuarioDe(red, borrador.redes[red])
        if (valor) redes[red] = valor
      }
      const nuevo = await api.actualizarMiPerfil({
        biografia: borrador.biografia,
        redes,
        /* Administración no tiene ficha donde guardarlos: no se mandan. */
        ...(papel === 'admin'
          ? {}
          : { fechaNacimiento: borrador.fechaNacimiento || null, direccion: borrador.direccion }),
        ...(papel === 'apoderado' ? { distrito: borrador.distrito } : {}),
      })
      const confirmado = aBorrador(nuevo)
      setDato(nuevo)
      setGuardado(confirmado)
      setBorrador(confirmado)
      setAviso({ tipo: 'ok', texto: 'Cambios guardados' })
    } catch (problema) {
      setAviso({ tipo: 'error', texto: mensajeAmable(problema) })
    } finally {
      setGuardando(false)
    }
  }

  const hoy = new Date().toISOString().slice(0, 10)

  return (
    <>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Biografía">
          {gris('biografia') ? (
            <Esqueleto className="h-[102px] w-full rounded-[10px]" />
          ) : (
            <textarea
              rows={4}
              maxLength={600}
              value={borrador.biografia}
              onChange={e => cambiar('biografia', e.target.value)}
              placeholder="Contanos un poco sobre vos..."
              aria-label="Biografía"
              className="w-full resize-none rounded-[10px] border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
            />
          )}
          {papel === 'admin' ? (
            <Campo icono={BadgeCheck} etiqueta="Tipo de cuenta">
              <SoloLectura>{tipoCuenta ?? 'Administración'}</SoloLectura>
            </Campo>
          ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {papel === 'alumno' ? (
              <Campo icono={GraduationCap} etiqueta="Nivel educativo">
                <SoloLectura gris={gris('nivelEducativo')}>
                  {dato.nivelEducativo ?? 'Sin matrícula activa'}
                </SoloLectura>
              </Campo>
            ) : papel === 'docente' ? (
              <Campo icono={BookOpen} etiqueta="Especialidad">
                <SoloLectura gris={gris('especialidad')}>
                  {dato.especialidad ?? 'Sin especialidad registrada'}
                </SoloLectura>
              </Campo>
            ) : (
              <Campo icono={BriefcaseBusiness} etiqueta="Ocupación">
                <SoloLectura gris={gris('ocupacion')}>
                  {dato.ocupacion ?? 'Sin ocupación registrada'}
                </SoloLectura>
              </Campo>
            )}
            <Campo icono={Hash} etiqueta="Código">
              <SoloLectura gris={gris('codigo')}>{dato.codigo ?? '—'}</SoloLectura>
            </Campo>
          </div>
          )}
        </Tarjeta>

        <Tarjeta
          titulo="Información personal"
          subtitulo={
            papel === 'admin'
              ? 'Los registra el colegio y se cambian desde Cuentas.'
              : papel === 'apoderado'
                ? 'El nombre lo registra el colegio; podés mantener actualizado tu domicilio.'
                : 'El nombre lo registra el colegio; la fecha de nacimiento y la dirección las podés actualizar vos.'
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo icono={User} etiqueta="Nombre">
              <SoloLectura gris={gris('nombres')}>{dato.nombres}</SoloLectura>
            </Campo>
            <Campo icono={User} etiqueta="Apellido">
              <SoloLectura gris={gris('apellidos')}>{dato.apellidos}</SoloLectura>
            </Campo>
          </div>
          {papel === 'admin' && (
            <Campo icono={Mail} etiqueta="Correo">
              <SoloLectura>{dato.email}</SoloLectura>
            </Campo>
          )}
          {(papel === 'alumno' || papel === 'docente') && (
            <Campo icono={CalendarDays} etiqueta="Fecha de nacimiento">
              {gris('fechaNacimiento') ? (
                <EsqueletoCampo />
              ) : (
                <SelectorFecha
                  modo="fecha"
                  etiqueta="Fecha de nacimiento"
                  valor={borrador.fechaNacimiento}
                  max={hoy}
                  onCambio={v => cambiar('fechaNacimiento', v)}
                  className={`${CAMPO} flex min-w-0 items-center justify-between gap-2 text-left tabular-nums`}
                />
              )}
            </Campo>
          )}
          {papel !== 'admin' && (
          <Campo icono={MapPin} etiqueta="Dirección">
            {gris('direccion') ? (
              <EsqueletoCampo />
            ) : (
              <input
                type="text"
                maxLength={200}
                value={borrador.direccion}
                onChange={e => cambiar('direccion', e.target.value)}
                placeholder="Calle, número y distrito"
                aria-label="Dirección"
                className={CAMPO}
              />
            )}
          </Campo>
          )}
          {papel === 'apoderado' && (
            <Campo icono={MapPin} etiqueta="Distrito">
              {gris('distrito') ? (
                <EsqueletoCampo />
              ) : (
                <input
                  type="text"
                  maxLength={80}
                  value={borrador.distrito}
                  onChange={e => cambiar('distrito', e.target.value)}
                  placeholder="Distrito"
                  aria-label="Distrito"
                  className={CAMPO}
                />
              )}
            </Campo>
          )}
        </Tarjeta>
      </div>

      {papel === 'apoderado' && (
        <Tarjeta
          titulo="Estudiantes a cargo"
          subtitulo="El colegio administra los vínculos y las matrículas asociadas a tu cuenta."
          className="mt-6"
        >
          {dato.pupilos.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {dato.pupilos.map(pupilo => (
                <div
                  key={pupilo.id}
                  className="flex items-center gap-3 rounded-[12px] border border-outline-variant bg-surface-container-low/40 p-4"
                >
                  <Users size={18} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">{pupilo.nombre}</p>
                    <p className="truncate text-xs text-on-surface-variant">
                      {pupilo.grado ?? 'Sin matrícula activa'} · {pupilo.parentesco}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">No hay estudiantes vinculados a esta cuenta.</p>
          )}
        </Tarjeta>
      )}

      <Tarjeta
        titulo="Redes sociales"
        subtitulo="Compartí tus perfiles para que la comunidad te encuentre."
        className="mt-6"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {REDES.map(r => (
            <TarjetaRed
              key={r.red}
              {...r}
              valor={borrador.redes[r.red]}
              /* Discord ocupa la fila entera: es la quinta y queda sola. */
              ancha={r.red === 'discord'}
              actualizando={gris(r.red)}
              onCambio={valor => cambiarRed(r.red, valor)}
              onSalir={valor => cambiarRed(r.red, usuarioDe(r.red, valor))}
            />
          ))}
        </div>
      </Tarjeta>

      <div className="mt-6 flex items-center justify-end gap-4 border-t border-outline-variant pt-6">
        {aviso && (
          <p
            role="status"
            className={`flex items-center gap-1.5 text-sm font-medium ${
              aviso.tipo === 'ok' ? 'text-tertiary' : 'text-error'
            }`}
          >
            {aviso.tipo === 'ok' && <Check size={15} strokeWidth={2.25} />}
            {aviso.texto}
          </p>
        )}
        <button
          type="button"
          disabled={!hayCambios || guardando}
          onClick={() => void guardar()}
          className="rounded-[7px] bg-primary px-6 py-2 text-sm font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95 disabled:pointer-events-none disabled:opacity-50"
        >
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </>
  )
}

/* ── Piezas ── */

const CAMPO =
  'w-full rounded-[10px] border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary'

/**
 * Apartado del perfil: filete gris delgado y sin sombra. Dentro, la única
 * línea es la que separa el título de su contenido.
 */
function Tarjeta({
  titulo,
  subtitulo,
  className = '',
  children,
}: {
  titulo: string
  subtitulo?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`${APARTADO_PERFIL} ${className}`}>
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{titulo}</h2>
        {subtitulo && <p className="mt-1 text-sm text-on-surface-variant">{subtitulo}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function Campo({
  icono: Icono,
  etiqueta,
  children,
}: {
  icono: LucideIcon
  etiqueta: string
  children: ReactNode
}) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium text-on-surface">
        <Icono size={16} strokeWidth={1.75} className="text-on-surface-variant" />
        {etiqueta}
      </p>
      {children}
    </div>
  )
}

/** Dato que registra el colegio: con candado, porque no se cambia desde acá. */
function SoloLectura({ gris = false, children }: { gris?: boolean; children: ReactNode }) {
  if (gris) return <EsqueletoCampo />
  return (
    <div className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-outline-variant bg-surface-container-low/50 px-3 py-2 text-sm text-on-surface">
      <span className="truncate">{children}</span>
      <Lock size={13} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
    </div>
  )
}

/** El hueco de un campo mientras llega su valor nuevo: su mismo alto y radio. */
function EsqueletoCampo() {
  return <Esqueleto className="h-[38px] w-full rounded-[10px]" />
}

/**
 * Una red: su logo sobre una ficha de su color, el campo del usuario y un
 * botón que abre el perfil —o, en Discord, que no tiene dirección pública,
 * copia el usuario—.
 */
function TarjetaRed({
  nombre,
  descripcion,
  prefijo,
  enlace,
  placeholder,
  Logo,
  ficha,
  logo,
  valor,
  ancha,
  actualizando,
  onCambio,
  onSalir,
}: (typeof REDES)[number] & {
  valor: string
  ancha: boolean
  /** Su usuario acaba de cambiar desde afuera: el campo va en gris un instante. */
  actualizando: boolean
  onCambio: (valor: string) => void
  onSalir: (valor: string) => void
}) {
  const [copiado, setCopiado] = useState(false)
  const usuario = valor.trim()

  useEffect(() => {
    if (!copiado) return
    const t = setTimeout(() => setCopiado(false), 1600)
    return () => clearTimeout(t)
  }, [copiado])

  const BOTON =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface'

  return (
    <div className={`${TARJETA_INTERNA_PERFIL} ${ancha ? 'lg:col-span-2' : ''}`}>
      <div className="flex items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${ficha}`}
        >
          <Logo size={17} className={logo} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight text-on-surface">{nombre}</p>
          <p className="truncate text-[11px] leading-tight text-on-surface-variant">
            {descripcion}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        {actualizando ? (
          <Esqueleto className="h-9 min-w-0 flex-1 rounded-[10px]" />
        ) : (
          <label className="flex h-9 min-w-0 flex-1 items-center overflow-hidden rounded-[10px] border border-outline-variant bg-surface transition-colors focus-within:border-primary">
            {prefijo && (
              <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-on-surface-variant">
                {prefijo}
              </span>
            )}
            <input
              type="text"
              value={valor}
              onChange={e => onCambio(e.target.value)}
              onBlur={e => onSalir(e.currentTarget.value)}
              placeholder={placeholder}
              aria-label={`Usuario de ${nombre}`}
              spellCheck={false}
              autoCapitalize="off"
              className={`h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-on-surface outline-none placeholder:font-normal placeholder:text-on-surface-variant/70 ${
                prefijo ? 'pr-3' : 'px-3'
              }`}
            />
          </label>
        )}

        {enlace ? (
          <a
            href={usuario ? enlace(usuario) : undefined}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`Abrir mi ${nombre}`}
            aria-disabled={!usuario}
            title={usuario ? `Abrir ${enlace(usuario)}` : 'Escribí tu usuario para abrirlo'}
            className={`${BOTON} ${usuario ? '' : 'pointer-events-none opacity-40'}`}
          >
            <ExternalLink size={15} strokeWidth={1.75} />
          </a>
        ) : (
          <button
            type="button"
            disabled={!usuario}
            onClick={() => {
              void navigator.clipboard?.writeText(usuario).then(() => setCopiado(true))
            }}
            aria-label={copiado ? 'Usuario copiado' : `Copiar mi usuario de ${nombre}`}
            title={copiado ? 'Copiado' : 'Copiar usuario'}
            className={`${BOTON} disabled:pointer-events-none disabled:opacity-40`}
          >
            {copiado ? (
              <Check size={15} strokeWidth={2} className="text-tertiary" />
            ) : (
              <Copy size={15} strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>
    </div>
  )
}

/** El mismo marco que el perfil: dos tarjetas arriba y la de redes abajo. */
function PerfilGeneralEsqueleto() {
  return (
    <ZonaEsqueleto que="tu perfil">
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {[0, 1].map(i => (
          <div key={i} className={`space-y-4 ${APARTADO_PERFIL}`}>
            <Esqueleto className="h-4 w-32" />
            <div className="h-px bg-outline-variant" />
            <Esqueleto className="h-[92px] w-full rounded-[10px]" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Esqueleto className="h-9 w-full rounded-[10px]" />
              <Esqueleto className="h-9 w-full rounded-[10px]" />
            </div>
          </div>
        ))}
      </div>
      <div className={`mt-6 space-y-4 ${APARTADO_PERFIL}`}>
        <Esqueleto className="h-4 w-36" />
        <div className="h-px bg-outline-variant" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Esqueleto key={i} className="h-[108px] w-full rounded-[12px]" />
          ))}
        </div>
      </div>
    </ZonaEsqueleto>
  )
}
