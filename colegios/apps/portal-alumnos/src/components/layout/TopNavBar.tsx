import { useLocation } from 'react-router-dom'
import type { CursoRail } from '../../data/cursos'
import { useHorario } from '../../datos'

const RUTAS: Record<string, string> = {
  '/home': 'Mis cursos',
  '/foro': 'Foro',
  '/tareas': 'Tareas',
  '/notas': 'Notas',
  '/horario': 'Horario',
  '/evaluar-docentes': 'Encuestas',
  '/mensajes': 'Chat',
  '/perfil': 'Mi perfil',
}

/** La cabecera muestra la sección actual o el nombre del curso abierto. */
function resolver(pathname: string, cursos: CursoRail[]): string {
  if (RUTAS[pathname]) return RUTAS[pathname]
  const partes = pathname.split('/').filter(Boolean)
  if (partes[0] === 'foro') return 'Foro'
  if (partes[0] === 'clases') return cursos.find(c => c.id === partes[1])?.titulo ?? 'Curso'
  return 'Mis cursos'
}

export default function TopNavBar() {
  const { cursos } = useHorario()
  const { pathname } = useLocation()
  const actual = resolver(pathname, cursos)

  return (
    <header className="portal-topbar sticky top-0 z-50 flex w-full min-w-0 items-center gap-4 border-b border-outline-variant px-6">
      <nav aria-label="Ubicación" className="min-w-0 flex-1">
        <span className="portal-topbar-title block truncate">{actual}</span>
      </nav>
    </header>
  )
}
