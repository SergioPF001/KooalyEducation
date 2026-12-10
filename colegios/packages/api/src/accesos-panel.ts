import { useMemo } from 'react'
import {
  Activity,
  ClockArrowUp,
  GraduationCap,
  Grid2x2,
  Megaphone,
  MessageSquareMore,
  Notebook,
  Star,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { MODULOS_ADMIN, esAdminCompleto, modulosDe, type ModuloAdmin } from './modulos'
import { urlDelPortal } from './portales'
import { useSesion } from './sesion'

/** El mismo icono que lleva cada módulo en el menú del panel. */
export const ICONO_MODULO: Record<ModuloAdmin, LucideIcon> = {
  aulas: Grid2x2,
  cursos: GraduationCap,
  cuentas: User,
  notas: Notebook,
  asistencia: ClockArrowUp,
  pagos: Activity,
  reportes: Wallet,
  anuncios: Megaphone,
  mensajeria: MessageSquareMore,
  resenas: Star,
}

export interface AccesoAlPanel {
  clave: ModuloAdmin
  nombre: string
  /** Dirección absoluta: el panel es otra aplicación. */
  href: string
  icono: LucideIcon
}

/**
 * Los accesos directos al panel que le dio la dirección a esta cuenta.
 *
 * Los usan los portales de profesores y de padres para sumar una sección
 * «Administración» a su menú: el docente que coordina las aulas sigue
 * trabajando en su portal, y desde ahí salta a los módulos que le tocan —y
 * solo a esos—. Sin módulos delegados la lista está vacía y la sección no se
 * dibuja. Cambia en vivo: cuando la dirección toca los módulos, la sesión se
 * renueva y la lista con ella.
 */
export function useAccesosAlPanel(): AccesoAlPanel[] {
  const { usuario } = useSesion()

  return useMemo(() => {
    const roles = usuario?.roles ?? []
    /* La administración completa vive en el panel: no llega a estos menús. */
    if (esAdminCompleto(roles)) return []

    const suyos = new Set(modulosDe(roles))
    const panel = urlDelPortal('admin')
    return MODULOS_ADMIN.filter(m => suyos.has(m.clave)).map(m => ({
      clave: m.clave,
      nombre: m.nombre,
      href: `${panel}${m.ruta}`,
      icono: ICONO_MODULO[m.clave],
    }))
  }, [usuario])
}
