import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Comprobando, portalDe, urlDelPortal, urlConTema, useSesion } from '@kooaly/api'
import { useAccesoPanel } from '../../acceso'

/**
 * Guarda de las rutas del panel.
 *
 * Una ruta fuera de lo delegado vuelve al primer módulo de la cuenta. Y si se
 * quedó sin ninguno —la dirección le quitó el último mientras lo tenía
 * abierto—, vuelve a su portal: el panel ya no tiene nada para ella.
 */
export function GuardaModulos({ children }: { children: ReactNode }) {
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  const acceso = useAccesoPanel()

  if (!usuario || acceso.puedeVer(pathname)) return <>{children}</>

  if (acceso.inicio) return <Navigate to={acceso.inicio} replace />

  const suyo = portalDe(usuario.roles)
  if (suyo && suyo !== 'admin') {
    window.location.replace(urlConTema(urlDelPortal(suyo)))
    return <Comprobando />
  }
  return <>{children}</>
}
