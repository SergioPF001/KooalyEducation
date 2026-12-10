import { tieneAccesoAdministrativo } from './modulos'
import { urlConTema } from './tema'

/**
 * A qué portal pertenece cada rol.
 *
 * Los cuatro portales son aplicaciones distintas, así que iniciar sesión en el
 * que no toca no puede quedarse en un aviso: hay que llevar a la persona al
 * suyo. Un alumno que abre el portal de administración porque alguien le pasó
 * el enlace debe acabar en el de alumnos, no en una pantalla vacía.
 *
 * Las direcciones salen del entorno para que producción no dependa de los
 * puertos de desarrollo. Si no hay variable, se usan los de `npm run dev`, que
 * es lo que corre en la máquina de quien programa.
 */

export type RolPortal = 'alumno' | 'apoderado' | 'docente' | 'admin'

/** El portal de cada rol, en el orden en que se decide cuál gana. */
const PORTALES: Record<RolPortal, { nombre: string; variable: string; local: string }> = {
  /*
   * Administración primero: una cuenta puede ser docente y administrativa a
   * la vez —el subdirector que además dicta—, y en ese caso su sitio es el
   * panel, que es el que da acceso a todo lo demás.
   */
  admin: {
    nombre: 'Administración',
    variable: 'VITE_PORTAL_ADMIN',
    local: 'http://localhost:5176',
  },
  docente: {
    nombre: 'Profesores',
    variable: 'VITE_PORTAL_PROFESORES',
    local: 'http://localhost:5175',
  },
  apoderado: {
    nombre: 'Padres',
    variable: 'VITE_PORTAL_PADRES',
    local: 'http://localhost:5174',
  },
  alumno: {
    nombre: 'Alumnos',
    variable: 'VITE_PORTAL_ALUMNOS',
    local: 'http://localhost:5173',
  },
}

const RUTAS_RED: Record<RolPortal, string> = {
  alumno: '/',
  apoderado: '/padres/',
  docente: '/profesor/',
  admin: '/admin/',
}

/**
 * Precedencia cuando una cuenta tiene varios roles.
 *
 * No es alfabética ni casual: va del alcance mayor al menor. Quien administra
 * el colegio entra al panel aunque además dicte; quien es docente y apoderado
 * —cosa habitual, el profesor con hijos en el mismo colegio— entra a su portal
 * de trabajo, y desde ahí puede abrir el de padres a mano.
 */
const PRECEDENCIA: RolPortal[] = ['admin', 'docente', 'apoderado', 'alumno']

/** La dirección del portal de un rol. */
export function urlDelPortal(rol: RolPortal): string {
  const portal = PORTALES[rol]
  if (import.meta.env?.MODE === 'network') {
    return `${window.location.origin}${RUTAS_RED[rol]}`
  }
  const configurada = import.meta.env?.[portal.variable] as string | undefined
  return (configurada ?? portal.local).replace(/\/$/, '')
}

export function nombreDelPortal(rol: RolPortal): string {
  return PORTALES[rol].nombre
}

/** El portal que le toca a una cuenta, según sus roles. */
export function portalDe(roles: readonly string[]): RolPortal | null {
  const suyo = PRECEDENCIA.find(rol => roles.includes(rol))
  if (suyo) return suyo
  /* Una cuenta que solo tiene módulos delegados —sin perfil de docente ni de
     apoderado— no tiene otro sitio que el panel. */
  return tieneAccesoAdministrativo(roles) ? 'admin' : null
}

/**
 * ¿Está esta cuenta en el portal que le corresponde?
 *
 * Se compara contra el portal donde corre la página, que llega por
 * `VITE_PORTAL` —cada aplicación declara cuál es—. Sin esa variable no se
 * puede saber, y entonces no se redirige a nadie: mover a alguien por una
 * suposición es peor que dejarlo donde está.
 */
export function portalDeEstaApp(): RolPortal | null {
  const declarado = import.meta.env?.VITE_PORTAL as string | undefined
  if (!declarado) return null

  return declarado in PORTALES ? (declarado as RolPortal) : null
}

/**
 * A dónde mandar a esta cuenta, o `null` si ya está donde debe.
 *
 * Devuelve una dirección absoluta porque el destino es otra aplicación en otro
 * origen: el enrutador de esta no puede llegar ahí. La sesión viaja igual,
 * porque la cookie de refresco es del servidor y no del portal.
 */
export function destinoDeSesion(roles: readonly string[]): string | null {
  const suyo = portalDe(roles)
  const aqui = portalDeEstaApp()

  /* Quien tiene módulos del panel delegados vive en su portal —el docente en
     el de profesores—, pero entra al panel desde el menú «Administración»:
     ahí no se le echa. Qué módulos puede abrir lo decide el propio panel. */
  if (aqui === 'admin' && tieneAccesoAdministrativo(roles)) return null

  if (!suyo || !aqui || suyo === aqui) return null
  return urlConTema(urlDelPortal(suyo))
}

/** Una sola sede para el acceso y la recuperación; configurable en producción. */
export function urlDeAcceso(ruta = '/login', desde?: string): string {
  const base = (import.meta.env?.VITE_ACCESO_URL ?? `${urlDelPortal('admin').replace(/\/$/, '')}/login`)
  const url = new URL(base)
  if (ruta === '/recuperar') url.pathname = url.pathname.replace(/\/login\/?$/, '/recuperar')
  if (desde) url.searchParams.set('desde', desde)
  return urlConTema(url.href)
}

export function esAccesoCentral(): boolean {
  const acceso = new URL(urlDeAcceso())
  const raiz = acceso.pathname.replace(/\/login\/?$/, '')
  return window.location.origin === acceso.origin &&
    [acceso.pathname, `${raiz}/recuperar`].includes(window.location.pathname)
}

/** Solo se admiten retornos a portales autorizados, nunca a URLs arbitrarias. */
export function destinoTrasAcceso(roles: readonly string[]): string | null {
  const rol = portalDe(roles)
  if (!rol) return null
  const desde = new URLSearchParams(window.location.search).get('desde')
  if (desde) {
    try {
      const destino = new URL(desde)
      for (const permitido of PRECEDENCIA) {
        if (!roles.includes(permitido) && !(permitido === 'admin' && tieneAccesoAdministrativo(roles))) continue
        const portal = new URL(urlDelPortal(permitido) + '/')
        if (destino.origin === portal.origin && destino.pathname.startsWith(portal.pathname) &&
            !/\/(login|recuperar)\/?$/.test(destino.pathname)) return urlConTema(destino.href)
      }
    } catch { /* Un retorno inválido se descarta. */ }
  }
  return urlConTema(`${urlDelPortal(rol).replace(/\/$/, '')}/home`)
}
