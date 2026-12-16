import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BellRing,
  Building2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Receipt,
  Ticket,
  UserRound,
  UsersRound,
  X,
  Landmark,
} from 'lucide-react'
import { useSesion } from '../lib/sesion'
import BotonPortal from './BotonPortal'
import Buscador from './Buscador'
import Campana from './Campana'
import { unir } from './ui'

interface Enlace {
  a: string
  texto: string
  icono: typeof Home
  fin?: boolean
}

function grupos(rol: string): { titulo: string; items: Enlace[] }[] {
  if (rol === 'cliente') {
    return [
      {
        titulo: 'Mi espacio',
        items: [
          { a: '/', texto: 'Resumen', icono: Home, fin: true },
          { a: '/facturacion', texto: 'Facturación', icono: Receipt },
          { a: '/soporte', texto: 'Soporte', icono: Ticket },
        ],
      },
      { titulo: 'Cuenta', items: [{ a: '/cuenta', texto: 'Mi cuenta', icono: UserRound }] },
    ]
  }
  return [
    {
      titulo: 'Operación',
      items: [
        { a: '/equipo', texto: 'Resumen', icono: LayoutDashboard, fin: true },
        { a: '/equipo/solicitudes', texto: 'Solicitudes', icono: ClipboardList },
        { a: '/equipo/suscripciones', texto: 'Suscripciones', icono: CreditCard },
        { a: '/equipo/clientes', texto: 'Clientes', icono: Building2 },
        { a: '/equipo/facturas', texto: 'Facturas', icono: Receipt },
        { a: '/soporte', texto: 'Soporte', icono: Ticket },
      ],
    },
    {
      titulo: 'Ajustes',
      items: [
        { a: '/equipo/recordatorios', texto: 'Recordatorios', icono: BellRing },
        ...(rol === 'admin' ? [{ a: '/equipo/formas-pago', texto: 'Formas de pago', icono: Landmark }, { a: '/equipo/miembros', texto: 'Equipo', icono: UsersRound }] : []),
        { a: '/cuenta', texto: 'Mi cuenta', icono: UserRound },
      ],
    },
  ]
}

/** Menú lateral fijo, compartido por el equipo y los clientes. */
function Navegacion({ alElegir }: { alElegir?: () => void }) {
  const { usuario, equipo } = useSesion()
  if (!usuario) return null
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center px-3">
        <Link to={equipo ? '/equipo' : '/'} onClick={alElegir} className="min-w-0">
          <img src={`${import.meta.env.BASE_URL}kooaly-marca.png`} alt="Kooaly Educación" className="h-6 w-auto max-w-[170px] object-contain object-left" />
        </Link>
      </div>
      <div className="sidebar-search shrink-0 px-3 pt-2.5 pb-1"><Buscador compacto /></div>
      <nav aria-label="Navegación principal" className="flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {grupos(usuario.rol).map((g) => <div key={g.titulo} className="mb-4">
          <div className="flex items-center gap-2 py-1 text-[10px] leading-4 font-semibold tracking-[0.02em] text-on-surface-variant uppercase">
            <span>{g.titulo}</span><span className="h-px flex-1 bg-outline-variant" aria-hidden="true" />
          </div>
          <ul className="flex flex-col gap-0.5 pt-0.5">{g.items.map((e) => <li key={e.a}>
            <NavLink to={e.a} end={e.fin} onClick={alElegir} aria-label={e.texto}
              className={({ isActive }) => unir('flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-[14px] leading-5 transition-colors', isActive ? 'border border-outline-variant bg-surface-container font-medium text-on-surface' : 'text-text-secondary hover:bg-surface-hover hover:text-on-surface')}
            >{({ isActive }) => <><e.icono size={15} strokeWidth={1.85} className={unir('shrink-0', isActive ? 'text-on-surface' : 'text-on-surface-variant')} /><span className="whitespace-nowrap">{e.texto}</span></>}</NavLink>
          </li>)}</ul>
        </div>)}
      </nav>
      {!equipo && <div className="border-t border-outline-variant p-3"><BotonPortal /></div>}
    </div>
  )
}

/** El avatar de la barra superior con su menú: datos de la cuenta y salir. */
function MenuCuenta() {
  const { usuario, salir, equipo } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierto])
  if (!usuario) return null
  const nombreCorto = usuario.nombre.trim().split(/\s+/)[0] || usuario.nombre
  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        aria-label="Tu cuenta"
        className="flex h-9 items-center justify-center gap-2 rounded-[7px] px-1 text-[14px] text-text-secondary transition hover:bg-surface-hover"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[6px] bg-surface-container-high text-[12px] font-medium text-text-secondary">{nombreCorto[0]?.toUpperCase()}</span>
        <span className="hidden max-w-28 truncate font-medium sm:block">{nombreCorto}</span>
      </button>
      {abierto && (
        <div className="aparecer absolute top-12 right-0 z-30 w-64 rounded-[8px] border border-outline-variant bg-surface p-1.5 shadow-lg">
          <div className="px-3 py-2.5">
            <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
            <p className="truncate text-xs text-on-surface-variant">{usuario.email}</p>
            {equipo && <p className="mt-1 text-xs text-on-surface-variant">{usuario.rol === 'admin' ? 'Administrador' : 'Asesor'} · Kooaly</p>}
          </div>
          <div className="my-1 h-px bg-outline-variant" />
          <Link to="/cuenta" onClick={() => setAbierto(false)} className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm hover:bg-surface-hover">
            <UserRound size={16} strokeWidth={2} className="text-on-surface-variant" /> Mi cuenta
          </Link>
          <button type="button" onClick={() => void salir()} className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm hover:bg-surface-hover">
            <LogOut size={16} strokeWidth={2} className="text-on-surface-variant" /> Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}

/** Marco de las páginas con sesión: el contenido y la barra superior comparten desplazamiento. */

const NOMBRES_RUTA: Record<string, string> = {
  equipo: 'Resumen', solicitudes: 'Solicitudes', suscripciones: 'Suscripciones',
  clientes: 'Clientes', facturas: 'Facturas', facturacion: 'Facturación', recordatorios: 'Recordatorios', 'formas-pago': 'Formas de pago',
  miembros: 'Equipo', soporte: 'Soporte', cuenta: 'Mi cuenta',
}

export default function Shell() {
  const { equipo } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const { pathname } = useLocation()
  const partes = pathname.split('/').filter(Boolean)
  const claveRuta = partes[0] === 'equipo' ? (partes[1] ?? 'equipo') : partes[0]
  const nombreRuta = NOMBRES_RUTA[claveRuta] ?? 'Resumen'
  useEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="empresa-panel flex h-full bg-background">
      <aside className="hidden w-64 shrink-0 overflow-hidden border-r border-outline-variant bg-surface lg:block"><Navegacion /></aside>

      {abierto && (
        <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setAbierto(false)}>
          <aside className="aparecer relative h-full w-72 bg-surface" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar menú" className="absolute top-4 right-3 rounded-[8px] p-1.5 text-on-surface-variant hover:bg-surface-hover">
              <X size={20} />
            </button>
            <Navegacion alElegir={() => setAbierto(false)} />
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 overflow-y-auto">
        <header className="flex h-[60px] items-center gap-3 bg-background px-4 sm:px-6">
          <button type="button" onClick={() => setAbierto(true)} aria-label="Abrir menú" className="rounded-[8px] p-2 text-on-surface hover:bg-surface-hover lg:hidden">
            <Menu size={20} strokeWidth={2} />
          </button>
          <img src={`${import.meta.env.BASE_URL}kooaly-marca.png`} alt="Kooaly Educación" className="h-6 w-auto sm:hidden" />
          <div className="hidden min-w-0 flex-1 items-center gap-4 text-[14px] leading-5 sm:flex">
            <PanelLeft size={17} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
            <Link to={equipo ? '/equipo' : '/'} className="font-medium text-on-surface-variant hover:text-on-surface">Kooaly</Link>
            <ChevronRight size={15} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
            <span className="truncate font-semibold text-on-surface">{nombreRuta}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Campana />
            <MenuCuenta />
          </div>
        </header>
        {/* La clave por ruta reinicia la animación de entrada en cada página. */}
        <div key={pathname} className="aparecer mx-auto w-full px-4 py-6 sm:px-6 lg:px-7 lg:py-7"><Outlet /></div>
      </main>
    </div>
  )
}
