import { NavLink } from 'react-router-dom'

const mobileItems = [
  { to: '/home',     icon: 'home',          label: 'Inicio' },
  { to: '/horario',  icon: 'calendar_today',label: 'Horario' },
  { to: '/tareas',   icon: 'task',          label: 'Tareas' },
  { to: '/mensajes', icon: 'chat_bubble',   label: 'Chat' },
  { to: '/perfil',   icon: 'account_circle',label: 'Yo' },
]

export default function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl flex justify-around items-center py-3 px-6 z-50 shadow-[0_-8px_24px_-4px_rgba(0,80,213,0.08)]">
      {mobileItems.map(({ to, icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 ${isActive ? 'text-primary' : 'text-slate-400'}`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className="material-symbols-outlined"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                {icon}
              </span>
              <span className="text-[10px] font-bold">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
