import AccountMenu from './AccountMenu'
import { LogoSidebar, MarcaSidebar, TooltipRail } from '@kooaly/api'
import { useState, useEffect, useRef, useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import {
  House,
  LayoutGrid,
  BookOpen,
  UsersRound,
  NotebookPen,
  CalendarCheck2,
  ChartNoAxesCombined,
  WalletCards,
  Megaphone,
  MessageSquare,
  PanelLeftOpen,
  PanelLeftClose,
  Settings,
  Star,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { nombreDelPortal, portalDe, urlDelPortal, urlConTema, useSesion, PanelNexa, SeccionNexa } from '@kooaly/api'
import { AnimatedThemeToggler } from '../ui/animated-theme-toggler'
import { useAccesoPanel } from '../../acceso'

/** `externo`: otra aplicación —el portal propio—, no una ruta de esta. */
type NavItem = { to: string; icon: LucideIcon; label: string; externo?: boolean }
type NavSection = { label?: string; items: NavItem[] }

const sections: NavSection[] = [
  {
    items: [{ to: '/home', icon: House, label: 'Inicio' }],
  },
  {
    label: 'Gestión',
    items: [
      { to: '/aulas', icon: LayoutGrid, label: 'Aulas' },
      { to: '/cursos', icon: BookOpen, label: 'Cursos' },
    ],
  },
  {
    label: 'Control Académico',
    items: [
      { to: '/cuentas', icon: UsersRound, label: 'Cuentas' },
      { to: '/notas', icon: NotebookPen, label: 'Notas y Libretas' },
      { to: '/asistencia', icon: CalendarCheck2, label: 'Asistencia' },
      { to: '/resenas', icon: Star, label: 'Reseñas' },
    ],
  },
  {
    label: 'Tesorería',
    items: [
      { to: '/pagos', icon: WalletCards, label: 'Pagos' },
      { to: '/reportes', icon: ChartNoAxesCombined, label: 'Reportes' },
    ],
  },
  {
    label: 'Comunicación',
    items: [
      { to: '/anuncios', icon: Megaphone, label: 'Anuncios' },
      { to: '/mensajeria', icon: MessageSquare, label: 'Mensajería' },
    ],
  },
  {
    label: 'Institución',
    items: [{ to: '/configuracion', icon: Settings, label: 'Configuración' }],
  },
]

/** Curva y duración compartidas por todas las transiciones del rail. */
const EASE = 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'

/** Persiste entre navegaciones (cada página monta su propio shell). */
let globalIsExpanded = false

/**
 * El menú que le toca a la cuenta.
 *
 * La administración completa ve todo. Una cuenta con módulos delegados ve
 * solo esos, y arriba de todo la vuelta a su portal —el de profesores, el de
 * padres—, que es desde donde llegó.
 */
function useSecciones(): NavSection[] {
  const { usuario } = useSesion()
  const acceso = useAccesoPanel()

  return useMemo(() => {
    const visibles = sections
      .map(s => ({ ...s, items: s.items.filter(i => acceso.puedeVer(i.to)) }))
      .filter(s => s.items.length > 0)
    if (acceso.completo) return visibles

    const suyo = usuario ? portalDe(usuario.roles) : null
    if (!suyo || suyo === 'admin') return visibles
    return [
      {
        items: [
          {
            to: urlConTema(urlDelPortal(suyo)),
            icon: Undo2,
            label: `Portal de ${nombreDelPortal(suyo)}`,
            externo: true,
          },
        ],
      },
      ...visibles,
    ]
  }, [acceso, usuario])
}

export default function Sidebar() {
  const [isExpanded, setIsExpanded] = useState(globalIsExpanded)
  const rail = useRef<HTMLElement>(null)
  const secciones = useSecciones()

  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', isExpanded ? '16rem' : '55px')
  }, [isExpanded])

  const toggle = () => {
    const next = !isExpanded
    globalIsExpanded = next
    setIsExpanded(next)
  }

  return (
    <>
      <aside
        ref={rail}
        data-expanded={isExpanded}
        className={`portal-sidebar sticky left-0 top-0 z-40 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-outline-variant bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-[width] md:flex ${EASE} ${
          isExpanded ? 'w-64' : 'w-[55px]'
        }`}
      >
        {/* Cabecera — las dos variantes se funden en cruz para que no salte al animar.
            Expandida mide 63px para que el separador de 1px que va debajo ocupe
            exactamente la franja 63–64px, la misma que el borde inferior de la
            barra superior (h-16 con border-box). */}
        <div
          className={`relative shrink-0 transition-[height] ${EASE} ${isExpanded ? 'h-[63px]' : 'h-[72px]'}`}
        >
          <div
            inert={!isExpanded}
            aria-hidden={!isExpanded}
            className={`absolute inset-0 flex items-center justify-between gap-2 px-4 transition-opacity duration-200 ${
              isExpanded ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <NavLink to="/home" aria-label="Kooaly — Inicio" className="min-w-0">
              {/* Marca horizontal compartida; conserva la transición del menú. */}
              <MarcaSidebar
                className={`ml-2 h-8 w-auto max-w-[170px] origin-left object-contain object-left transition-[scale,opacity] ${EASE} ${
                  isExpanded ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                }`}
              />
            </NavLink>
            <ToggleButton expanded onClick={toggle} />
          </div>

          <div
            inert={isExpanded}
            aria-hidden={isExpanded}
            className={`absolute inset-0 flex flex-col items-center justify-center gap-2.5 transition-opacity duration-200 ${
              isExpanded ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            <LogoSidebar alAbrirMenu={toggle} />
          </div>
        </div>

        {/* Separador: a todo el ancho al expandir, y contraído igual que los de sección */}
        <div
          className={`portal-sidebar-header-divider h-px shrink-0 bg-outline-variant transition-all ${EASE} ${isExpanded ? 'w-full' : 'mx-auto w-9'}`}
        />

        {/* Navegación. Se desplaza sin barra visible: en la columna plegada
            la barra se comía el ancho y descentraba los iconos. */}
        <nav
          className={`portal-sidebar-nav flex flex-1 flex-col overflow-y-auto overflow-x-hidden py-3 [scrollbar-width:none] transition-all [&::-webkit-scrollbar]:hidden ${EASE} ${isExpanded ? 'px-3' : 'px-0'}`}
        >
          {secciones.map((section, i) => (
            <div
              key={section.label ?? `s-${i}`}
              className={`flex w-full flex-col ${isExpanded ? '' : 'items-center'}`}
            >
              {section.label && <SectionHeader label={section.label} expanded={isExpanded} />}

              <div className={`flex flex-col gap-0.5 ${isExpanded ? 'w-full' : 'items-center'}`}>
                {section.items.map(item => (
                  <RailLink key={item.to} item={item} expanded={isExpanded} />
                ))}
              </div>
            </div>
          ))}
          <SeccionNexa expandido={isExpanded} />
        </nav>

        <div className="portal-sidebar-footer">
          <AccountMenu expandido={isExpanded} />
          <AnimatedThemeToggler className="portal-sidebar-theme" duration={500} data-tooltip="Cambiar tema" />
        </div>
      </aside>

      {/* Contraído, cada icono muestra su nombre en un globo negro al pasar
          el mouse o al llegar con el teclado. */}
      <TooltipRail contenedor={rail} activo={!isExpanded} />

      {/* El chat de Nexa: entre el rail y la página, a la que empuja
          a la derecha al abrirse. */}
      <PanelNexa />
    </>
  )
}

function ToggleButton({ expanded, onClick }: { expanded: boolean; onClick: () => void }) {
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen
  const label = expanded ? 'Contraer menú' : 'Expandir menú'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="group flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-surface transition-colors hover:bg-surface-container"
    >
      <Icon size={18} strokeWidth={1.75} />
    </button>
  )
}

/**
 * Rótulo de sección. Al contraerse, el texto se reduce a cero y solo
 * queda la línea, que pasa a medir los 36px del rail.
 */
function SectionHeader({ label, expanded }: { label: string; expanded: boolean }) {
  return (
    <div
      className={`portal-sidebar-section-heading flex w-full items-center transition-all ${EASE} ${
        expanded ? 'gap-3 px-3 pb-1.5 pt-4' : 'justify-center gap-0 py-2.5'
      }`}
    >
      <span
        className={`portal-sidebar-section-label overflow-hidden whitespace-nowrap text-[10px] font-semibold uppercase leading-[15px] tracking-wider text-on-surface-variant transition-[max-width,opacity] ${EASE} ${
          expanded ? 'max-w-[140px] opacity-100' : 'max-w-0 opacity-0'
        }`}
      >
        {label}
      </span>
      {/* Contraído mide lo mismo que el separador de la cabecera (w-9 centrado) */}
      <div className={`h-px bg-outline-variant ${expanded ? 'flex-1' : 'w-9'}`} />
    </div>
  )
}

function RailLink({ item, expanded }: { item: NavItem; expanded: boolean }) {
  const { to, icon: Icon, label } = item

  /* El portal propio es otra aplicación: un enlace de verdad, que recarga, y
     nunca «activo» porque no es una pantalla de este panel. */
  if (item.externo) {
    return (
      <a
        href={to}
        title={expanded ? undefined : label}
        aria-label={label}
        className={`portal-sidebar-link group flex shrink-0 items-center rounded-[10px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
          expanded ? 'w-full gap-3 px-3 py-1' : 'h-10 w-10 justify-center gap-0'
        }`}
      >
        <Icon size={18} strokeWidth={1.75} className="shrink-0 text-on-surface" />
        <span
          className={`overflow-hidden whitespace-nowrap text-[13px] font-normal leading-5 text-on-surface transition-[max-width,opacity] ${EASE} ${
            expanded ? 'max-w-[170px] opacity-100' : 'max-w-0 opacity-0'
          }`}
        >
          {label}
        </span>
      </a>
    )
  }

  return (
    <NavLink
      to={to}
      title={expanded ? undefined : label}
      aria-label={label}
      className={({ isActive }) =>
        `portal-sidebar-link group flex shrink-0 items-center rounded-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
          expanded ? 'w-full gap-3 px-3 py-1' : 'h-10 w-10 justify-center gap-0'
        } ${
          isActive ? 'bg-outline-variant' : 'hover:bg-surface-container'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            size={18}
            strokeWidth={1.75}
            className={`shrink-0 transition-colors ${
              isActive ? 'text-on-surface' : 'text-on-surface'
            }`}
          />
          <span
            className={`overflow-hidden whitespace-nowrap text-[13px] font-normal leading-5 text-on-surface transition-[max-width,opacity] ${EASE} ${
              expanded ? 'max-w-[170px] opacity-100' : 'max-w-0 opacity-0'
            }`}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  )
}
