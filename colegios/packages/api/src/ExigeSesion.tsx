import { ProveedorInstitucion } from './institucion/ProveedorInstitucion'
import type { ReactNode } from 'react'

import { useSesion } from './sesion'
import { PantallaCargando } from './Cargando'
import { destinoDeSesion, portalDe, portalDeEstaApp, urlDeAcceso } from './portales'
import { tieneAccesoAdministrativo } from './modulos'
import { FaviconInstitucional } from './favicon'

/**
 * Se ve mientras se comprueba si la cookie de refresco sigue viva.
 *
 * Es la misma pantalla de espera que usa el resto del sistema; se deja con
 * nombre propio porque lo que se está esperando tiene nombre —la sesión— y
 * porque el guardián la enseña en dos sitios distintos.
 */
export function Comprobando() {
  return <PantallaCargando que="Comprobando tu sesión" />
}

/**
 * Puerta de cada portal: sin sesión no se monta nada.
 *
 * Envuelve al enrutador entero, así que no hay forma de renderizar una
 * pantalla sin sesión: ni siquiera llega a montarse. Esa garantía es la razón
 * de que la comprobación viva aquí y no repartida por cada pantalla, donde la
 * que se olvidara se pintaría a medias con datos vacíos antes de redirigir.
 *
 * Al redirigir guarda de dónde venía, para que entrar devuelva a la pantalla
 * que se pidió y no siempre al inicio: quien abre el enlace de una tarea
 * espera acabar en la tarea.
 */
export function ExigeSesion({ children }: { children: ReactNode }) {
  const { usuario, actor, comprobando } = useSesion()

  if (comprobando) return <Comprobando />

  // No montar datos protegidos hasta resolver la identidad y permisos del servidor.
  if (usuario && !actor) return <Comprobando />

  /*
   * Con sesión pero en el portal que no toca —un alumno que abre el enlace del
   * panel— se le lleva al suyo. Aquí y no solo en el acceso, porque a este
   * portal se puede llegar con la sesión ya abierta desde otro: la cookie de
   * refresco es del servidor y vale para los cuatro.
   */
  if (usuario) {
    const otroPortal = destinoDeSesion(actor?.roles ?? [])
    if (otroPortal) {
      window.location.replace(otroPortal)
      return <Comprobando />
    }
  }

  const roles = actor?.roles ?? []
  const portal = portalDeEstaApp()
  const autorizado = portal === 'admin'
    ? tieneAccesoAdministrativo(roles)
    : portal !== null && roles.includes(portal)
  if (!usuario || actor?.usuarioId !== usuario.id) {
    window.location.replace(urlDeAcceso('/login', window.location.href))
    return <Comprobando />
  }
  if (!portalDe(roles) || !autorizado) {
    return <p role="alert">Tu cuenta no tiene acceso a este portal.</p>
  }

  /* Con la sesión ya abierta, el ícono de la pestaña sigue al logo del colegio. */
  return (
    <ProveedorInstitucion>
      <FaviconInstitucional />
      {children}
    </ProveedorInstitucion>
  )
}
