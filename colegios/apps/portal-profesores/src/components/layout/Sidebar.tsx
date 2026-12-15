import AccountMenu from './AccountMenu'
import { LogoSidebar, MarcaSidebar, TooltipRail } from '@kooaly/api'
import { useState, useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Book,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  LayoutGrid,
  MessageCircle,
  MessageSquare,
  NotebookPen,
  PanelLeftOpen,
  PanelLeftClose,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react'
import { useAccesosAlPanel, PanelNexa, SeccionNexa } from '@kooaly/api'
import { AnimatedThemeToggler } from '../ui/animated-theme-toggler'
import { rutaCurso } from '../../data/cursos'
import { useCursos, useMiAulaForo } from '../../datos'

/** `externo`: un módulo del panel de administración, que es otra aplicación. */
type NavItem = { to: string; icon: LucideIcon; label: string; externo?: boolean }

/**
 * Una sección del rail. Académico y Comunidad son fijas —sus opciones son
 * pocas y se usan todo el tiempo—; la única plegable es Cursos, que crece con
 * la cantidad de cursos a cargo.
 */
type NavSection = {
  id: string
  label: string
  items: NavItem[]
}

/** Primera opción, suelta: el inicio del docente son sus clases. */
const inicio: NavItem = { to: '/home', icon: BookOpen, label: 'Mis clases' }

/** Curva y duración compartidas por todas las transiciones del rail. */
const EASE = 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'

/** Persisten entre navegaciones (cada página monta su propio shell). */
let globalIsExpanded = false
let globalCursosAbierto = true

export default function Sidebar() {
  /* Los módulos del panel que la dirección le delegó a esta cuenta; sin
     ninguno, la sección no se dibuja. */
  const accesosPanel = useAccesosAlPanel()
  const { cursos } = useCursos()
  /* Sin tutoría activa no hay aula para la que armar un foro: el ítem se
     esconde en vez de llevar a una pantalla de aviso. Las secciones se
     arman acá adentro —y no en el scope del módulo— justamente para poder
     filtrar según este hook. */
  const { aulas } = useMiAulaForo()
  const tieneForo = aulas.length > 0

  const sections: NavSection[] = [
    {
      id: 'academico',
      label: 'Académico',
      items: [
        { to: '/tareas', icon: ClipboardList, label: 'Actividades' },
        { to: '/calificaciones', icon: NotebookPen, label: 'Calificaciones' },
        { to: '/horario', icon: CalendarDays, label: 'Horario' },
      ],
    },
    {
      id: 'comunidad',
      label: 'Comunidad',
      items: [
        { to: '/mensajes', icon: MessageSquare, label: 'Mensajería' },
        ...(tieneForo ? [{ to: '/foro', icon: MessageCircle, label: 'Foro' } as NavItem] : []),
      ],
    },
  ]

  const [isExpanded, setIsExpanded] = useState(globalIsExpanded)
  const rail = useRef<HTMLElement>(null)
  const [cursosAbierto, setCursosAbierto] = useState(globalCursosAbierto)

  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', isExpanded ? '16rem' : '55px')
  }, [isExpanded])

  const toggle = () => {
    const next = !isExpanded
    globalIsExpanded = next
    setIsExpanded(next)
  }

  const alternarCursos = () => {
    const next = !cursosAbierto
    globalCursosAbierto = next
    setCursosAbierto(next)
  }

  /** Contraído no hay ancho para desplegar nada: el clic abre el rail. */
  const abrirRail = () => {
    globalIsExpanded = true
    setIsExpanded(true)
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

        {/* Separador: a todo el ancho al expandir, y contraído más corto */}
        <div
          className={`portal-sidebar-header-divider h-px shrink-0 bg-outline-variant transition-all ${EASE} ${isExpanded ? 'w-full' : 'mx-auto w-9'}`}
        />

        {/* Navegación. Se desplaza sin barra visible: en la columna plegada
            la barra se comía el ancho y descentraba los iconos. */}
        <nav
          className={`portal-sidebar-nav flex flex-1 flex-col overflow-y-auto overflow-x-hidden py-3 [scrollbar-width:none] transition-all [&::-webkit-scrollbar]:hidden ${EASE} ${isExpanded ? 'px-3' : 'px-0'}`}
        >
          {/* Mis clases va suelto arriba, sin rótulo de sección */}
          <div className={`flex flex-col gap-0.5 ${isExpanded ? 'w-full' : 'items-center'}`}>
            <RailLink item={inicio} expanded={isExpanded} />
          </div>

          {/* Secciones fijas */}
          {sections.map(section => (
            <SeccionFija key={section.id} label={section.label} expanded={isExpanded}>
              {section.items.map(item => (
                <RailLink key={item.to} item={item} expanded={isExpanded} />
              ))}
            </SeccionFija>
          ))}

          {accesosPanel.length > 0 && (
            <SeccionFija label="Administración" expanded={isExpanded}>
              {accesosPanel.map(m => (
                <RailLink
                  key={m.clave}
                  item={{ to: m.href, icon: m.icono, label: m.nombre, externo: true }}
                  expanded={isExpanded}
                />
              ))}
            </SeccionFija>
          )}

          {/* Cursos — el único plegable; los títulos necesitan el ancho del
              rail expandido, así que contraído se sustituye por un icono que
              lo abre. */}
          {isExpanded ? (
            <SeccionAcordeon
              id="cursos"
              label="Cursos"
              abierto={cursosAbierto}
              onToggle={alternarCursos}
            >
              {cursos.map(curso => (
                <CursoLink key={curso.id} curso={curso} />
              ))}
            </SeccionAcordeon>
          ) : (
            <div className="flex w-full flex-col items-center">
              <div className="portal-sidebar-collapsed-divider flex w-full items-center justify-center py-2.5">
                <div className="h-px w-9 bg-outline-variant" />
              </div>
              <button
                type="button"
                onClick={abrirRail}
                title="Cursos"
                aria-label="Cursos"
                className="portal-sidebar-link group flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
              >
                <LayoutGrid size={18} strokeWidth={1.75} className="shrink-0 text-on-surface" />
              </button>
            </div>
          )}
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

function ToggleButton({
  expanded,
  onClick,
  className = '',
}: {
  expanded: boolean
  onClick: () => void
  /** Ajustes de posición del propio botón; no entra en el flujo del rail. */
  className?: string
}) {
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen
  const label = expanded ? 'Contraer menú' : 'Expandir menú'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`group flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-surface transition-colors hover:bg-surface-container ${className}`}
    >
      <Icon size={18} strokeWidth={1.75} />
    </button>
  )
}

/**
 * Sección fija: solo el rótulo y una línea que corre hasta el borde. Contraído
 * el texto se reduce a cero y queda la línea corta, igual que el separador de
 * la cabecera.
 */
function SeccionFija({
  label,
  expanded,
  children,
}: {
  label: string
  expanded: boolean
  children: React.ReactNode
}) {
  return (
    <div className={`flex w-full flex-col ${expanded ? '' : 'items-center'}`}>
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
        <div className={`h-px bg-outline-variant ${expanded ? 'flex-1' : 'w-9'}`} />
      </div>

      <div className={`flex flex-col gap-0.5 ${expanded ? 'w-full' : 'items-center'}`}>
        {children}
      </div>
    </div>
  )
}

/**
 * Sección plegable: el rótulo es el botón y la flecha gira al abrir.
 *
 * El cuerpo se anima con `grid-template-rows` de 0fr a 1fr, que es lo que
 * permite plegar hasta el alto real del contenido sin fijarlo a mano.
 */
function SeccionAcordeon({
  id,
  label,
  abierto,
  onToggle,
  children,
}: {
  id: string
  label: string
  abierto: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  const panelId = `seccion-${id}`

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        aria-controls={panelId}
        className="portal-sidebar-group-toggle group flex w-full items-center gap-2 rounded-[7px] px-3 pb-1.5 pt-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary"
      >
        <LayoutGrid size={16} strokeWidth={1.75} className="shrink-0" />
        <span className="flex-1 truncate text-left text-[10px] font-semibold uppercase leading-[15px] tracking-wider text-on-surface-variant transition-colors group-hover:text-on-surface">
          {label}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-on-surface transition-transform ${EASE} ${abierto ? '' : '-rotate-90'}`}
        />
      </button>

      <div
        id={panelId}
        className={`grid transition-[grid-template-rows,opacity] ${EASE} ${
          abierto ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="portal-sidebar-submenu flex w-full flex-col gap-0.5">{children}</div>
        </div>
      </div>
    </div>
  )
}

function RailLink({ item, expanded }: { item: NavItem; expanded: boolean }) {
  const { to, icon: Icon, label } = item

  /* Un módulo del panel es otra aplicación: enlace de verdad, que recarga, y
     nunca «activo» porque no es una pantalla de este portal. La flecha avisa
     de que se sale. */
  if (item.externo) {
    return (
      <a
        href={to}
        title={expanded ? undefined : label}
        aria-label={`${label} (panel de administración)`}
        className={`portal-sidebar-link group flex shrink-0 items-center rounded-[10px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
          expanded ? 'w-full gap-3 px-3 py-1' : 'h-10 w-10 justify-center gap-0'
        }`}
      >
        <Icon size={18} strokeWidth={1.75} className="shrink-0 text-on-surface" />
        <span
          className={`overflow-hidden whitespace-nowrap text-[13px] font-normal leading-5 text-on-surface transition-[max-width,opacity] ${EASE} ${
            expanded ? 'max-w-[170px] flex-1 opacity-100' : 'max-w-0 opacity-0'
          }`}
        >
          {label}
        </span>
        {expanded && (
          <ArrowUpRight
            size={13}
            strokeWidth={2}
            className="shrink-0 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100"
          />
        )}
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
      <Icon size={18} strokeWidth={1.75} className="shrink-0 text-on-surface" />
      <span
        className={`overflow-hidden whitespace-nowrap text-[13px] font-normal leading-5 text-on-surface transition-[max-width,opacity] ${EASE} ${
          expanded ? 'max-w-[170px] opacity-100' : 'max-w-0 opacity-0'
        }`}
      >
        {label}
      </span>
    </NavLink>
  )
}

/**
 * Curso dentro del acordeón. Solo aparece con el rail expandido, así que no
 * necesita la variante contraída: el título puede recortarse con normalidad.
 */
function CursoLink({ curso }: { curso: { id: string; titulo: string; area: string } }) {
  return (
    <NavLink
      to={rutaCurso(curso.id)}
      title={`${curso.titulo} · ${curso.area}`}
      className={({ isActive }) =>
        `portal-sidebar-sublink group flex w-full shrink-0 items-center gap-3 rounded-[10px] px-3 py-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
          isActive ? 'bg-outline-variant' : 'hover:bg-surface-container'
        }`
      }
    >
      <Book size={16} strokeWidth={1.75} className="shrink-0 text-on-surface" />
      <span className="min-w-0 flex-1 truncate text-left text-[13px] font-normal leading-5 text-on-surface">
        {curso.titulo}
      </span>
    </NavLink>
  )
}
