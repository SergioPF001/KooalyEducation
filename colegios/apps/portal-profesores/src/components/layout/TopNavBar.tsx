import { useLocation } from 'react-router-dom'
import type { Curso } from '../../data/cursos'
import { useCursos } from '../../datos'

const RUTAS: Record<string, string> = {
  '/home': 'Mis clases',
  '/tareas': 'Actividades',
  '/calificaciones': 'Calificaciones',
  '/calificaciones/tutoria': 'Comentarios de tutoría',
  '/horario': 'Horario',
  '/mensajes': 'Chat',
  '/foro': 'Foro',
  '/perfil': 'Mi perfil',
}

/** Las páginas internas conservan el nombre del curso, sin cadenas de navegación. */
function resolver(pathname: string, cursos: Curso[]): string {
  if (RUTAS[pathname]) return RUTAS[pathname]
  const partes = pathname.split('/').filter(Boolean)
  if (partes[0] === 'clases' || partes[0] === 'tareas') {
    return cursos.find(c => c.id === partes[1])?.titulo ?? 'Curso'
  }
  if (partes[0] === 'foro') return 'Foro'
  return 'Mis clases'
}

export default function TopNavBar() {
  const { cursos } = useCursos()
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
