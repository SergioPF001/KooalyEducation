import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BellRing,
  Building2,
  ClipboardList,
  CreditCard,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { useSesion } from '../lib/sesion'
import { unir } from './ui'

interface Enlace {
  a: string
  texto: string
  icono: ReactNode
  fin?: boolean
}

const ic = (Icono: typeof Home) => <Icono size={18} strokeWidth={2} className="shrink-0" />

function enlaces(rol: string): { grupo?: string; items: Enlace[] }[] {
  if (rol === 'cliente') {
    return [
      {
        items: [
          { a: '/', texto: 'Mis instituciones', icono: ic(Home), fin: true },
          { a: '/soporte', texto: 'Soporte', icono: ic(LifeBuoy) },
          { a: '/cuenta', texto: 'Mi cuenta', icono: ic(UserRound) },
        ],
      },
    ]
  }
  return [
    {
      grupo: 'Operación',
      items: [
        { a: '/equipo', texto: 'Resumen', icono: ic(LayoutDashboard), fin: true },
        { a: '/equipo/solicitudes', texto: 'Solicitudes', icono: ic(ClipboardList) },
        { a: '/equipo/suscripciones', texto: 'Suscripciones', icono: ic(CreditCard) },
        { a: '/equipo/clientes', texto: 'Clientes', icono: ic(Building2) },
        { a: '/soporte', texto: 'Soporte', icono: ic(LifeBuoy) },
      ],
    },
    {
      grupo: 'Ajustes',
      items: [
        { a: '/equipo/recordatorios', texto: 'Recordatorios', icono: ic(BellRing) },
        ...(rol === 'admin' ? [{ a: '/equipo/miembros', texto: 'Equipo', icono: ic(UsersRound) }] : []),
        { a: '/cuenta', texto: 'Mi cuenta', icono: ic(UserRound) },
      ],
    },
  ]
}

function Navegacion({ alElegir }: { alElegir?: () => void }) {
  const { usuario, salir } = useSesion()
  if (!usuario) return null
  const iniciales = usuario.nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <img src="/kooaly-marca.png" alt="Kooaly" className={usuario.rol === 'cliente' ? 'h-7 w-auto' : 'h-6 w-auto'} />
        {usuario.rol !== 'cliente' && (
          <span className="ml-2 rounded-full bg-surface-container px-2 py-0.5 text-[11px] font-semibold text-text-secondary">Equipo</span>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Navegación principal">
        {enlaces(usuario.rol).map((g, i) => (
          <div key={i} className="mb-4">
            {g.grupo && <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-text-muted uppercase">{g.grupo}</p>}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((e) => (
                <li key={e.a}>
                  <NavLink
                    to={e.a}
                    end={e.fin}
                    onClick={alElegir}
                    className={({ isActive }) =>
                      unir(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive ? 'bg-primary-container text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-on-surface',
                      )
                    }
                  >
                    {e.icono}
                    {e.texto}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-outline-variant p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-on-surface text-xs font-bold text-white">{iniciales}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
            <p className="truncate text-xs text-on-surface-variant">{usuario.email}</p>
          </div>
          <button type="button" onClick={() => void salir()} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-full p-2 text-on-surface-variant hover:bg-surface-hover hover:text-on-surface">
            <LogOut size={18} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  )
}

/** Marco de las páginas con sesión: barra lateral fija y, en el móvil, un cajón. */
export default function Shell() {
  const [abierto, setAbierto] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 border-r border-outline-variant bg-surface lg:block">
        <Navegacion />
      </aside>

      {abierto && (
        <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setAbierto(false)}>
          <aside className="aparecer h-full w-72 bg-surface" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar menú" className="absolute top-4 left-60 rounded-full p-1.5 text-on-surface-variant">
              <X size={20} />
            </button>
            <Navegacion alElegir={() => setAbierto(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-outline-variant bg-surface px-4 lg:hidden">
          <button type="button" onClick={() => setAbierto(true)} aria-label="Abrir menú" className="rounded-full p-2 text-on-surface hover:bg-surface-hover">
            <Menu size={20} strokeWidth={2} />
          </button>
          <img src="/kooaly-marca.png" alt="Kooaly" className="h-6 w-auto" />
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

