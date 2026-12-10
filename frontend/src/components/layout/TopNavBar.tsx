import { Link } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'

const notifications = [
  {
    id: 1,
    icon: 'school',
    iconBg: 'bg-primary-container/20',
    iconColor: 'text-primary',
    title: 'Nueva Tarea: Matemáticas - Ecuaciones de Segundo Grado',
    time: 'hace 10m',
    unread: true,
  },
  {
    id: 2,
    icon: 'grade',
    iconBg: 'bg-tertiary-container/20',
    iconColor: 'text-tertiary',
    title: 'Calificación disponible: Biología - Examen Parcial',
    time: 'hace 2h',
    unread: true,
  },
  {
    id: 3,
    icon: 'campaign',
    iconBg: 'bg-secondary-container/20',
    iconColor: 'text-secondary',
    title: '¡Mañana es el día del deporte! No olvides tu uniforme.',
    time: 'hace 5h',
    unread: true,
  },
  {
    id: 4,
    icon: 'play_circle',
    iconBg: 'bg-surface-container-high',
    iconColor: 'text-on-surface-variant',
    title: 'Clase grabada: Historia - El Imperio Romano',
    time: 'hace 1 día',
    unread: false,
  },
]

export default function TopNavBar() {
  const [notifOpen, setNotifOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    if (notifOpen) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [notifOpen])

  const unreadCount = notifications.filter(n => n.unread).length

  return (
    <>
      {/* Backdrop overlay — z-[39] sits below sidebar (z-40) and navbar (z-50) */}
      {createPortal(
        <div
          onClick={() => setNotifOpen(false)}
          className={`fixed inset-0 z-[39] bg-black/20 backdrop-blur-sm transition-all duration-200
            ${notifOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        />,
        document.body
      )}
    <header className="sticky top-0 z-50 h-16 w-full min-w-0 flex justify-end items-center px-8">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">

          {/* Notifications */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setNotifOpen(prev => !prev)}
              className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors active:scale-95 relative
                ${notifOpen
                  ? 'text-primary bg-primary-container/20'
                  : 'text-slate-500 hover:text-primary hover:bg-slate-200'
                }`}
            >
              <span
                className="material-symbols-outlined"
                style={notifOpen ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                notifications
              </span>
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-error rounded-full" />
              )}
            </button>

            {/* Dropdown */}
            <div
              className={`absolute right-0 mt-3 w-96 bg-surface-container-lowest rounded-2xl shadow-2xl z-[100] overflow-hidden origin-top-right
                transition-all duration-200 ease-out
                ${notifOpen
                  ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
                }`}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-on-surface">Notificaciones</h2>
                  <span className="bg-primary-container text-on-primary-container text-xs font-bold px-2.5 py-1 rounded-full">
                    {unreadCount} Nuevas
                  </span>
                </div>

                <div className="space-y-1">
                  {notifications.map(notif => (
                    <div
                      key={notif.id}
                      className="group flex gap-4 p-4 rounded-xl cursor-pointer"
                    >
                      <div className={`w-10 h-10 flex-shrink-0 rounded-full ${notif.iconBg} flex items-center justify-center ${notif.iconColor}`}>
                        <span className="material-symbols-outlined text-[20px]">{notif.icon}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm leading-tight group-hover:text-primary group-hover:underline transition-colors ${notif.unread ? 'font-semibold text-on-surface' : 'font-medium text-on-surface-variant'}`}>
                          {notif.title}
                        </p>
                        <p className="text-xs text-on-surface-variant mt-1">{notif.time}</p>
                      </div>
                      {notif.unread && (
                        <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0" />
                      )}
                    </div>
                  ))}
                </div>

                <button className="w-full mt-6 py-3 text-sm font-bold text-primary hover:bg-primary-container/10 rounded-full transition-colors">
                  Ver todas las notificaciones
                </button>
              </div>
            </div>
          </div>

          {/* Help */}
          <button className="w-10 h-10 flex items-center justify-center rounded-full text-slate-500 hover:text-primary hover:bg-slate-200 transition-colors active:scale-95">
            <span className="material-symbols-outlined">help</span>
          </button>

          {/* Divider */}
          <div className="h-8 w-px bg-outline-variant/20 mx-1" />

          {/* User info + avatar */}
          <div className="flex items-center gap-3 ml-2">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-on-surface leading-none">Carlos García</p>
              <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mt-1">Estudiante</p>
            </div>
            <Link to="/perfil" className="group w-10 h-10 rounded-full block shrink-0 p-0.5 ring-2 ring-primary-container/30 transition-all hover:ring-primary">
              <img
                alt="Foto de perfil del estudiante"
                className="w-full h-full rounded-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDULU20z96SZSc1ERmi7pGGQiEPwN0H_jhAzP1-dRDVbsqGUr8myiZVIcR6uTj2OwPe05y7jKx4NhtplZJm5eWrE6lMJHkkKqdTDHUJdrhwgElurQ4_ltHeF6nAGhcMF2cl94mX7vJtvW-RphCtEhDxRvWYGwSRAaP-vlhpAoZiCiLOAr6BTvHhyyq-A8QOhfjTE1hjKKPUeZ3Qw9A1LNwtEznVSt0LuSh_TWo1H1Db7Dsz8x6T7et5XdBwUMQfSMSdK9zHqMn-G3TP"
              />
            </Link>
          </div>

        </div>
      </div>
    </header>
    </>
  )
}
