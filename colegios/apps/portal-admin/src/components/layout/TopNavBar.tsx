import { useLocation } from 'react-router-dom'

const RUTAS: Record<string, string> = {
  '/home': 'Inicio',
  '/aulas': 'Aulas',
  '/cursos': 'Cursos',
  '/alumnos': 'Alumnos',
  '/profesores': 'Docentes',
  '/padres': 'Padres',
  '/cuentas': 'Cuentas',
  '/cuentas/nueva': 'Nueva cuenta',
  '/notas': 'Notas y Libretas',
  '/asistencia': 'Asistencia',
  '/resenas': 'Reseñas',
  '/pagos': 'Pagos',
  '/pagos/registrar': 'Registrar pago',
  '/reportes': 'Reportes',
  '/anuncios': 'Anuncios',
  '/mensajeria': 'Chat',
  '/configuracion': 'Configuración',
  '/plan': 'Plan',
  '/facturacion': 'Facturación',
}

/** Los títulos compuestos anteriores se reducen al nombre de la vista actual. */
function resolver(pathname: string, title?: string): string {
  if (RUTAS[pathname]) return RUTAS[pathname]
  return title?.split('/').map(parte => parte.trim()).filter(Boolean).at(-1) ?? 'Inicio'
}

export default function TopNavBar({ title }: { title?: string }) {
  const { pathname } = useLocation()
  const actual = resolver(pathname, title)

  return (
    <header className="portal-topbar sticky top-0 z-50 flex w-full min-w-0 items-center gap-4 border-b border-outline-variant px-6">
      <nav aria-label="Ubicación" className="min-w-0 flex-1">
        <span className="portal-topbar-title block truncate">{actual}</span>
      </nav>
    </header>
  )
}
