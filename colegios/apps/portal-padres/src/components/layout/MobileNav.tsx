import AccountMenu from './AccountMenu'
import { NavLink } from 'react-router-dom'
import {
  type LucideIcon,
} from 'lucide-react'
import IconoCursos from '../ui/IconoCursos'
import IconoPagos from '../ui/IconoPagos'
import IconoNotas from '../ui/IconoNotas'
import IconoHorario from '../ui/IconoHorario'
import IconoMensajeria from '../ui/IconoMensajeria'

/** Subconjunto del rail: en móvil solo entran las secciones más usadas. */
const mobileItems: { to: string; icon: LucideIcon; label: string }[] = [
  { to: '/home', icon: IconoCursos, label: 'Cursos' },
  { to: '/notas', icon: IconoNotas, label: 'Notas' },
  { to: '/horario', icon: IconoHorario, label: 'Horario' },
  { to: '/pagos', icon: IconoPagos, label: 'Pagos' },
  { to: '/mensajes', icon: IconoMensajeria, label: 'Chat' },
]

export default function MobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-outline-variant bg-surface/95 px-2 py-2.5 backdrop-blur-xl md:hidden">
      {mobileItems.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 rounded-xl px-2 py-1 transition-colors ${
              isActive ? 'text-primary' : 'text-on-surface-variant'
            }`
          }
        >
          <Icon size={20} strokeWidth={1.75} />
          <span className="text-[10px] font-semibold">{label}</span>
        </NavLink>
      ))}
      <AccountMenu movil />
    </nav>
  )
}
