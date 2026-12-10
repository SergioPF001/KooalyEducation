import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import {
  Eye,
  EyeOff,
  Mail,
  Monitor,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Tablet,
  type LucideIcon,
} from 'lucide-react'
import { api } from '../endpoints'
import { useConsulta } from '../consulta'
import { ErrorApi, mensajeAmable } from '../errores'
import { Esqueleto } from '../Esqueleto'
import type { PreferenciasSeguridad, SesionAbierta, TipoDispositivo } from '../tipos'
import { APARTADO_PERFIL } from './contorno'

/* ────────────────────────────────────────────────────────────
   Seguridad de la cuenta, en «Mi perfil» de los cuatro portales:
   la verificación en dos pasos, los avisos de inicio de sesión y
   las sesiones abiertas. Todo se guarda en el servidor al pulsar;
   no hay un «Guardar» que esperar.
   ──────────────────────────────────────────────────────────── */

/** Las tarjetas «Seguridad» y «Sesiones», una debajo de la otra. */
export function SeguridadDeCuenta() {
  return (
    <>
      <TarjetaSeguridad />
      <TarjetaSesiones />
    </>
  )
}

/** El contenedor de los apartados del perfil: el mismo de las tarjetas vecinas. */
function Tarjeta({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: ReactNode }) {
  return (
    <section className={`mt-6 ${APARTADO_PERFIL}`}>
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{titulo}</h2>
        {subtitulo && <p className="mt-1 text-sm text-on-surface-variant">{subtitulo}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

const FILA = 'rounded-[12px] border border-outline-variant bg-surface-container-low/40 p-4'

/* ── Seguridad ── */

export function TarjetaSeguridad() {
  const { datos, cargando, error, recargar } = useConsulta(
    senal => api.seguridadCuenta(senal),
    [],
    { temas: [] }
  )
  /* La respuesta de cada cambio trae las preferencias al día: se pintan esas
     sin volver a pedirlas. */
  const [propias, setPropias] = useState<PreferenciasSeguridad | null>(null)
  const preferencias = propias ?? datos

  return (
    <Tarjeta titulo="Seguridad">
      {cargando && !preferencias ? (
        <>
          <Esqueleto className="h-[74px] w-full rounded-[12px]" />
          <Esqueleto className="h-[74px] w-full rounded-[12px]" />
        </>
      ) : !preferencias ? (
        <FalloCarga mensaje={mensajeAmable(error)} reintentar={recargar} />
      ) : (
        <>
          <DosPasos preferencias={preferencias} alCambiar={setPropias} />
          <AvisosInicioSesion preferencias={preferencias} alCambiar={setPropias} />
        </>
      )}
    </Tarjeta>
  )
}

function DosPasos({
  preferencias,
  alCambiar,
}: {
  preferencias: PreferenciasSeguridad
  alCambiar: (p: PreferenciasSeguridad) => void
}) {
  const { activo, politica } = preferencias.dosPasos
  const [confirmando, setConfirmando] = useState(false)
  const [contrasena, setContrasena] = useState('')
  const [mostrar, setMostrar] = useState(false)
  const [enCurso, setEnCurso] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const idCampo = useId()

  const descripcion =
    politica === 'obligatoria'
      ? 'Obligatoria en las cuentas con acceso administrativo: siempre te pedimos el código que enviamos a tu correo.'
      : politica === 'exenta'
        ? 'La cuenta principal de administración entra sin código.'
        : activo
          ? 'Te enviamos un código a tu correo cuando entras desde un dispositivo o una red que no usaste antes.'
          : 'Desactivada: basta tu contraseña para entrar desde cualquier lugar.'

  async function cambiar(nuevo: boolean, clave?: string) {
    setEnCurso(true)
    setError(null)
    try {
      alCambiar(await api.cambiarDosPasos(nuevo, clave))
      setConfirmando(false)
      setContrasena('')
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnCurso(false)
    }
  }

  /* Encenderla endurece el acceso y va directo; apagarla lo debilita, así
     que primero pide la contraseña. */
  const alPulsar = () => {
    setError(null)
    if (activo) setConfirmando(true)
    else void cambiar(true)
  }

  const desactivar = (evento: FormEvent) => {
    evento.preventDefault()
    if (contrasena) void cambiar(false, contrasena)
  }

  return (
    <div className={FILA}>
      <Opcion
        icono={ShieldCheck}
        titulo="Verificación en dos pasos"
        descripcion={descripcion}
        activo={activo}
        bloqueado={politica !== 'opcional' || confirmando}
        enCurso={enCurso && !confirmando}
        alPulsar={alPulsar}
      />

      {confirmando && (
        <form onSubmit={desactivar} className="mt-4 space-y-3 border-t border-outline-variant pt-4">
          <label htmlFor={idCampo} className="block text-sm text-on-surface">
            Confirma con tu contraseña para desactivarla. Sin el código, cualquiera que la conozca podrá entrar.
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56">
              <input
                id={idCampo}
                type={mostrar ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                value={contrasena}
                onChange={e => setContrasena(e.target.value)}
                disabled={enCurso}
                placeholder="Tu contraseña"
                className="h-10 w-full rounded-[7px] border border-outline-variant bg-surface-container py-2 pl-3 pr-11 [&::-ms-reveal]:hidden text-sm text-on-surface outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setMostrar(v => !v)}
                aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={mostrar}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-[7px] text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
              >
                {mostrar ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
              </button>
            </div>
            <button
              type="submit"
              disabled={enCurso || !contrasena}
              className="h-10 rounded-[7px] bg-error px-4 text-sm font-bold text-on-error outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-error disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enCurso ? 'Desactivando…' : 'Desactivar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmando(false)
                setContrasena('')
                setError(null)
              }}
              disabled={enCurso}
              className="h-10 rounded-[7px] border border-outline-variant px-4 text-sm font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  )
}

function AvisosInicioSesion({
  preferencias,
  alCambiar,
}: {
  preferencias: PreferenciasSeguridad
  alCambiar: (p: PreferenciasSeguridad) => void
}) {
  const activo = preferencias.avisosInicioSesion
  const [enCurso, setEnCurso] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function cambiar() {
    setEnCurso(true)
    setError(null)
    try {
      alCambiar(await api.cambiarAvisosInicioSesion(!activo))
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnCurso(false)
    }
  }

  return (
    <div className={FILA}>
      <Opcion
        icono={Mail}
        titulo="Avisos de inicio de sesión"
        descripcion={
          activo
            ? 'Te escribimos al correo cuando alguien entra a tu cuenta desde una red que no habías usado.'
            : 'Desactivados: no te avisaremos de los inicios de sesión desde redes nuevas.'
        }
        activo={activo}
        enCurso={enCurso}
        alPulsar={() => void cambiar()}
      />
      {error && (
        <p role="alert" className="mt-3 rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  )
}

/** Título, descripción e interruptor de una preferencia. */
function Opcion({
  icono: Icono,
  titulo,
  descripcion,
  activo,
  bloqueado = false,
  enCurso,
  alPulsar,
}: {
  icono: LucideIcon
  titulo: string
  descripcion: string
  activo: boolean
  bloqueado?: boolean
  enCurso: boolean
  alPulsar: () => void
}) {
  const idDescripcion = useId()
  return (
    <div className="flex items-center gap-3">
      <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-tight text-on-surface">{titulo}</p>
        <p id={idDescripcion} className="mt-1 text-[11px] leading-snug text-on-surface-variant">
          {descripcion}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-label={titulo}
        aria-describedby={idDescripcion}
        aria-busy={enCurso}
        disabled={bloqueado || enCurso}
        onClick={alPulsar}
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed ${
          activo ? 'bg-primary' : 'bg-surface-container-highest'
        } ${bloqueado ? 'opacity-50' : enCurso ? 'opacity-70' : ''}`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-surface transition-transform ${
            activo ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}

/* ── Sesiones ── */

/** Las que se ven sin desplegar: la actual y las más recientes. */
const SESIONES_VISIBLES = 5

const ICONO: Record<TipoDispositivo, LucideIcon> = {
  computadora: Monitor,
  celular: Smartphone,
  tablet: Tablet,
  otro: MonitorSmartphone,
}

export function TarjetaSesiones() {
  /* La hora de la consulta viaja con ella: «hace 5 min» se calcula contra el
     momento en que llegó la lista, no contra un reloj leído en el render. */
  const { datos, cargando, error, recargar } = useConsulta(
    async senal => ({ sesiones: await api.sesionesAbiertas(senal), ahora: Date.now() }),
    [],
    { temas: [] }
  )
  const [cerrando, setCerrando] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [desplegada, setDesplegada] = useState(false)

  /* Una sesión abierta en otro dispositivo mientras esta pestaña estaba en
     segundo plano aparece al volver a ella. */
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [recargar])

  async function cerrar(id: string | 'otras') {
    setCerrando(id)
    setFallo(null)
    try {
      if (id === 'otras') await api.cerrarOtrasSesiones()
      else await api.cerrarSesionAbierta(id)
      recargar()
    } catch (problema) {
      /* Ya estaba cerrada —desde otro dispositivo, o venció—: basta con
         poner la lista al día. */
      if (problema instanceof ErrorApi && problema.codigo === 'NO_ENCONTRADO') recargar()
      else setFallo(mensajeAmable(problema))
    } finally {
      setCerrando(null)
    }
  }

  const sesiones = datos?.sesiones ?? []
  const otras = sesiones.filter(s => !s.actual).length
  const ocultas = sesiones.length - SESIONES_VISIBLES
  const mostradas = desplegada ? sesiones : sesiones.slice(0, SESIONES_VISIBLES)

  return (
    <Tarjeta titulo="Sesiones" subtitulo="Los dispositivos donde tu cuenta sigue abierta. Si no reconoces alguno, ciérralo y cambia tu contraseña.">
      {cargando && !datos ? (
        <>
          <Esqueleto className="h-[74px] w-full rounded-[12px]" />
          <Esqueleto className="h-[74px] w-full rounded-[12px]" />
        </>
      ) : !datos ? (
        <FalloCarga mensaje={mensajeAmable(error)} reintentar={recargar} />
      ) : (
        <>
          {mostradas.map(sesion => (
            <FilaSesion
              key={sesion.id}
              sesion={sesion}
              ahora={datos.ahora}
              cerrando={cerrando === sesion.id || cerrando === 'otras'}
              deshabilitado={cerrando !== null}
              alCerrar={() => void cerrar(sesion.id)}
            />
          ))}
          {ocultas > 0 && (
            <button
              type="button"
              onClick={() => setDesplegada(v => !v)}
              aria-expanded={desplegada}
              className="rounded-[7px] text-[13px] font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
            >
              {desplegada ? 'Ver menos' : `Ver ${ocultas} ${ocultas === 1 ? 'sesión más' : 'sesiones más'}`}
            </button>
          )}
          {otras === 0 && (
            <p className="text-[13px] text-on-surface-variant">No tienes otras sesiones abiertas.</p>
          )}
          {fallo && (
            <p role="alert" className="rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">
              {fallo}
            </p>
          )}
          {otras > 1 && (
            <div className="flex justify-end border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={() => void cerrar('otras')}
                disabled={cerrando !== null}
                className="rounded-[7px] border border-outline-variant px-4 py-2 text-[13px] font-semibold text-error outline-none transition-colors hover:bg-error/5 focus-visible:ring-2 focus-visible:ring-error disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cerrando === 'otras' ? 'Cerrando…' : 'Cerrar las demás sesiones'}
              </button>
            </div>
          )}
        </>
      )}
    </Tarjeta>
  )
}

function FilaSesion({
  sesion,
  ahora,
  cerrando,
  deshabilitado,
  alCerrar,
}: {
  sesion: SesionAbierta
  ahora: number
  cerrando: boolean
  deshabilitado: boolean
  alCerrar: () => void
}) {
  const Icono = ICONO[sesion.tipo]
  const detalle = [
    sesion.actual ? 'Esta sesión' : `Activa ${haceCuanto(sesion.ultimaActividadEn, ahora)}`,
    describirIp(sesion.ip),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className={`flex items-center gap-3 ${FILA}`}>
      <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-tight text-on-surface">{sesion.dispositivo}</p>
        <p
          className="truncate text-[11px] leading-tight text-on-surface-variant"
          title={`Iniciada el ${FECHA.format(new Date(sesion.iniciadaEn))}`}
        >
          {detalle}
        </p>
      </div>
      {sesion.actual ? (
        <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-[11px] font-bold text-primary">
          Activa
        </span>
      ) : (
        <button
          type="button"
          onClick={alCerrar}
          disabled={deshabilitado}
          aria-label={`Cerrar la sesión de ${sesion.dispositivo}`}
          className="shrink-0 rounded-[7px] border border-outline-variant px-3 py-1.5 text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {cerrando ? 'Cerrando…' : 'Cerrar'}
        </button>
      )}
    </div>
  )
}

function FalloCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-dashed border-outline-variant p-4">
      <p className="text-sm text-on-surface-variant">{mensaje}</p>
      <button
        type="button"
        onClick={reintentar}
        className="rounded-[7px] border border-outline-variant px-3 py-1.5 text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        Reintentar
      </button>
    </div>
  )
}

const FECHA = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short' })
const DIA = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })

/** «hace un momento», «hace 5 min», «hace 3 h», «ayer», «hace 4 días», «el 2 oct». */
function haceCuanto(iso: string, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60_000))
  if (minutos < 2) return 'hace un momento'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.round(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.round(horas / 24)
  if (dias === 1) return 'ayer'
  if (dias < 7) return `hace ${dias} días`
  return `el ${DIA.format(new Date(iso))}`
}

/** La IP tal como la reconoce una persona: la de su propia máquina no es una dirección. */
function describirIp(ip: string | null): string | null {
  if (!ip) return null
  if (ip === '::1' || ip === '127.0.0.1') return 'Este equipo'
  return `IP ${ip}`
}
