import { useState } from 'react'
import { NavLink } from 'react-router-dom'

const navItems = [
  { to: '/home',     icon: 'home',          label: 'Inicio' },
  { to: '/tareas',   icon: 'task',          label: 'Tareas' },
  { to: '/notas',    icon: 'book_2',        label: 'Notas' },
  { to: '/horario',  icon: 'calendar_today',label: 'Horario' },
  { to: '/mensajes', icon: 'chat_bubble',   label: 'Mensajería' },
  { to: '/pagos',    icon: 'payments',      label: 'Pagos' },
]

// Persists between page component remounts in SPA navigation.
let lockSidebarExpansionUntilMouseLeave = false

export default function Sidebar() {
  const [isHovered, setIsHovered] = useState(false)
  const [isExpandLocked, setIsExpandLocked] = useState(lockSidebarExpansionUntilMouseLeave)

  const isExpanded = isHovered && !isExpandLocked

  const handleMouseEnter = () => {
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
    setIsExpandLocked(false)
    lockSidebarExpansionUntilMouseLeave = false
  }

  const handleNavSelection = () => {
    setIsExpandLocked(true)
    lockSidebarExpansionUntilMouseLeave = true
  }

  return (
    <aside
      className={`hidden md:flex flex-col py-8 px-2 gap-2 h-screen transition-all duration-300 overflow-hidden sticky left-0 top-0 bg-slate-50 shadow-sm z-40 shrink-0 ${
        isExpanded ? 'w-64' : 'w-16'
      }`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >

      {/* Logo */}
      <div className="flex items-center gap-3 px-3 mb-10 h-8">
        <span className="material-symbols-outlined text-blue-600 shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>school</span>
        <h1 className={`text-xl font-extrabold text-blue-600 tracking-tighter whitespace-nowrap transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0'}`}>Portal Alumno</h1>
      </div>

      {/* Nav items */}
      <nav className="flex flex-col gap-1 flex-1">
        {navItems.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={handleNavSelection}
            className={({ isActive }) =>
              isActive
                ? 'flex items-center gap-3 bg-white text-blue-600 rounded-xl px-3 py-3 shadow-sm font-medium text-sm'
                : 'flex items-center gap-3 text-slate-500 px-3 py-3 font-medium text-sm transition-all duration-300 hover:text-blue-500'
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className="material-symbols-outlined shrink-0"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {icon}
                </span>
                <span className={`whitespace-nowrap transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0'}`}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="mt-auto flex flex-col gap-1">
        <NavLink
          to="/ajustes"
          onClick={handleNavSelection}
          className={({ isActive }) =>
            isActive
              ? 'flex items-center gap-3 bg-white text-blue-600 rounded-xl px-3 py-3 shadow-sm font-medium text-sm'
              : 'flex items-center gap-3 text-slate-500 px-3 py-3 font-medium text-sm transition-all duration-300 hover:text-blue-500'
          }
        >
          {({ isActive }) => (
            <>
              <span
                className="material-symbols-outlined shrink-0"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                settings
              </span>
              <span className={`whitespace-nowrap transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0'}`}>Ajustes</span>
            </>
          )}
        </NavLink>

        <button className="flex items-center gap-3 text-slate-500 px-3 py-3 font-medium text-sm transition-all duration-300 hover:text-red-500 w-full text-left">
          <span className="material-symbols-outlined shrink-0">logout</span>
          <span className={`whitespace-nowrap transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0'}`}>Cerrar Sesión</span>
        </button>
      </div>

    </aside>
  )
}
