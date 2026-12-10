import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Check,
  ChevronDown,
} from 'lucide-react'
import { useChild } from '../../context/child-context'
import Retrato from '../ui/Retrato'

const RUTAS: Record<string, string> = {
  '/home': 'Cursos',
  '/notas': 'Notas',
  '/horario': 'Horario',
  '/pagos': 'Pagos',
  '/mensajes': 'Chat',
  '/perfil': 'Mi perfil',
}

function resolver(pathname: string): string {
  if (RUTAS[pathname]) return RUTAS[pathname]
  if (pathname.startsWith('/tareas')) return 'Tarea'
  if (pathname.startsWith('/clases')) return 'Curso'
  return 'Cursos'
}

export default function TopNavBar() {
  const { pathname } = useLocation()
  const actual = resolver(pathname)

  const [hijoAbierto, setHijoAbierto] = useState(false)
  /* El activo lo resuelve el contexto: la barra no debería decidir cuál, solo
     enseñarlo y dejar cambiarlo. */
  const { selectedChildId, setSelectedChildId, hijos, hijoActivo } = useChild()

  const hijoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!hijoAbierto) return
    const onDown = (e: MouseEvent) => {
      if (hijoRef.current && !hijoRef.current.contains(e.target as Node)) setHijoAbierto(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHijoAbierto(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [hijoAbierto])

  return (
    <header className="portal-topbar sticky top-0 z-50 flex w-full min-w-0 items-center gap-4 border-b border-outline-variant px-6">
      <nav aria-label="Ubicación" className="min-w-0 flex-1">
        <span className="portal-topbar-title block truncate">{actual}</span>
      </nav>

      {/* ── Selector de hijo ─────────────────────────────────────
          Todo el portal se lee «desde» un hijo, así que el selector va en la
          barra y no dentro de cada página. */}
      <div ref={hijoRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setHijoAbierto(v => !v)}
          aria-haspopup="menu"
          aria-expanded={hijoAbierto}
          className={`flex items-center gap-2.5 rounded-[10px] border bg-primary-container py-1 pl-1 pr-2.5 outline-none transition-[border-color,box-shadow] focus-visible:ring-2 focus-visible:ring-primary ${
            hijoAbierto
              ? 'border-primary shadow-sm'
              : 'border-outline-variant hover:border-primary hover:shadow-sm'
          }`}
        >
          <Retrato nombre={hijoActivo?.nombre ?? ''} avatar={hijoActivo?.avatar} tam={28} />
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block truncate text-[13px] font-semibold leading-4 text-primary">
              {hijoActivo?.nombre ?? 'Cargando…'}
            </span>
            <span className="block truncate text-[11px] leading-4 text-on-primary-container">
              {hijoActivo?.grado ?? ''}
            </span>
          </span>
          <ChevronDown
            size={14}
            strokeWidth={2}
            className={`shrink-0 text-primary transition-transform duration-200 ${
              hijoAbierto ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div
          role="menu"
          className={`absolute right-0 top-full z-[100] mt-2 w-[280px] origin-top-right overflow-hidden rounded-[10px] border border-outline-variant bg-surface shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-150 ease-out ${
            hijoAbierto ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
          }`}
        >
          <div className="px-4 pb-2.5 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Cambiar estudiante
            </p>
          </div>

          <div aria-hidden className="h-px bg-outline-variant" />

          <div className="space-y-0.5 p-1.5">
            {hijos.map(h => {
              const activo = h.id === selectedChildId
              return (
                <button
                  key={h.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSelectedChildId(h.id)
                    setHijoAbierto(false)
                  }}
                  className={`flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left outline-none transition-colors ${
                    activo ? 'bg-surface-container' : 'hover:bg-surface-container'
                  }`}
                >
                  <Retrato nombre={h.nombre} avatar={h.avatar} tam={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold leading-5 text-on-surface">
                      {h.nombre}
                    </span>
                    <span className="block truncate text-[12px] leading-4 text-on-surface-variant">
                      {h.grado}
                    </span>
                  </span>
                  {activo && <Check size={16} strokeWidth={2} className="shrink-0 text-primary" />}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </header>
  )
}
