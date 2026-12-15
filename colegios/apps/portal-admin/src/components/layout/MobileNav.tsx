import AccountMenu from './AccountMenu'
import { NavLink } from 'react-router-dom'
import { FolderGit2, Grid2x2, GraduationCap, UsersRound, WalletCards, type LucideIcon } from 'lucide-react'
import { useAccesoPanel } from '../../acceso'

/** Subconjunto del rail: en móvil solo entran las secciones más usadas. */
const mobileItems: { to: string; icon: LucideIcon; label: string }[] = [
  { to: '/home', icon: FolderGit2, label: 'Inicio' },
  { to: '/aulas', icon: Grid2x2, label: 'Aulas' },
  { to: '/cursos', icon: GraduationCap, label: 'Cursos' },
  /* Antes «Alumnos» y «Docentes», que llevaban a pantallas «en desarrollo»:
     las cuentas de cada rol viven en Cuentas. */
  { to: '/cuentas', icon: UsersRound, label: 'Cuentas' },
  { to: '/pagos', icon: WalletCards, label: 'Pagos' },
]

export default function MobileNav() {
  /* Con módulos delegados, solo los suyos: lo demás lo devolvería la guarda. */
  const { puedeVer } = useAccesoPanel()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-outline-variant bg-surface/95 px-2 py-2.5 backdrop-blur-xl md:hidden">
      {mobileItems
        .filter(i => puedeVer(i.to))
        .map(({ to, icon: Icon, label }) => (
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
