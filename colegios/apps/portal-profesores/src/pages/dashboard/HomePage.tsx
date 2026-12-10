import { useState, useRef, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Check } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import ActividadesSemanales from '../../components/dashboard/ActividadesSemanales'
import TarjetaCurso from '../../components/cursos/TarjetaCurso'
import { GrillaCursosEsqueleto } from '../../components/esqueletos/Cursos'
import { CarteleraDelPortal, EstadoCarga, EstadoVacio } from '@kooaly/api'
import { estaFinalizado } from '../../data/cursos'
import { useCursos } from '../../datos'

/* ── Filtros ─────────────────────────────────────────────────────────── */

/**
 * Accesos a las tres secciones académicas. «Cursos» es esta misma página; las
 * otras dos llevan a las páginas que ya existen en el rail lateral, así que
 * son enlaces y no pestañas de contenido.
 */
const PESTANAS = [
  { rotulo: 'Cursos', to: '/home' },
  { rotulo: 'Actividades', to: '/tareas' },
  { rotulo: 'Notas', to: '/calificaciones' },
] as const

type Avance = 'En dictado' | 'Finalizado'

/**
 * Periodos por los que se puede filtrar. «Periodo actual» resuelve contra el
 * año en curso, así no hay que tocar la lista cada enero.
 */
const PERIODOS = ['Periodo actual', 'Año 2025', 'Año 2024', 'Todos los periodos'] as const
type Periodo = (typeof PERIODOS)[number]

const ANIO_ACTUAL = new Date().getFullYear()

/** Devuelve el año que representa un periodo, o `null` si no filtra. */
function anioDelPeriodo(periodo: Periodo): number | null {
  if (periodo === 'Todos los periodos') return null
  if (periodo === 'Periodo actual') return ANIO_ACTUAL
  return Number(periodo.replace('Año ', ''))
}

export default function HomePage() {
  const { cursos, cargando, error, recargar } = useCursos()
  // Las píldoras son excluyentes entre sí y se apagan al volver a pulsarlas;
  // `null` es «sin filtrar por esto».
  const [avance, setAvance] = useState<Avance | null>('En dictado')
  const [periodo, setPeriodo] = useState<Periodo>('Periodo actual')

  const visibles = useMemo(() => {
    const anio = anioDelPeriodo(periodo)

    return cursos.filter(c => {
      if (avance === 'En dictado' && estaFinalizado(c)) return false
      if (avance === 'Finalizado' && !estaFinalizado(c)) return false
      if (anio !== null && c.anio !== anio) return false
      return true
    })
  }, [cursos, avance, periodo])

  /** Alterna una píldora: pulsarla ya activa la apaga. */
  const alternar = <T,>(actual: T | null, valor: T, set: (v: T | null) => void) =>
    set(actual === valor ? null : valor)

  return (
    <div className="portal-shell bg-background text-on-background h-screen flex overflow-hidden">
      <Sidebar />

      <div className="portal-content flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {/* A todo el ancho y pegado a la izquierda: las pestañas arrancan
              justo debajo de la barra superior, no centradas en un lienzo. */}
          <div className="flex min-h-0 w-full flex-1 flex-col px-6 pb-8 pt-5 sm:px-7">
            {/* El spinner solo en las recargas: la primera vez ya avisa el
                esqueleto de la grilla, y dos señales de lo mismo al lado se
                leen como dos cosas distintas cargando. El error se muestra
                siempre, haya datos o no. */}
            <EstadoCarga
              cargando={cargando && cursos.length > 0}
              error={error}
              recargar={recargar}
              que="tus clases"
            />

            {/* Los anuncios del colegio: aparecen solo si hay alguno vigente. */}
            <CarteleraDelPortal className="mb-6 xl:w-1/2" />

            {/* ── Pestañas ─────────────────────────────────────────── */}
            <div className="flex items-center border-b border-outline-variant">
              {PESTANAS.map(({ rotulo, to }) => {
                const activa = to === '/home'
                return (
                  <Link
                    key={rotulo}
                    to={to}
                    aria-current={activa ? 'page' : undefined}
                    className={`-mb-px flex items-center justify-center border-b-2 px-3 pb-3 text-sm leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                      activa
                        ? 'border-on-surface font-semibold text-on-surface'
                        : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {rotulo}
                  </Link>
                )
              })}
            </div>

            {/* ── Filtros y orden ──────────────────────────────────── */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <Pildora
                  activa={avance === 'En dictado'}
                  onClick={() => alternar(avance, 'En dictado', setAvance)}
                >
                  En dictado
                </Pildora>
                <Pildora
                  activa={avance === 'Finalizado'}
                  onClick={() => alternar(avance, 'Finalizado', setAvance)}
                >
                  Finalizado
                </Pildora>
              </div>

              <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
            </div>

            {/* ── Tarjetas + actividades ───────────────────────────
                La grilla ocupa lo que queda a la izquierda y el panel de
                actividades toma la columna derecha, del mismo ancho que una
                tarjeta. Por debajo de xl se apilan. En xl el panel llega
                hasta el pie de la página, como en el portal de alumnos. */}
            <div className="flex flex-col gap-5 pt-8 xl:min-h-0 xl:flex-1 xl:flex-row xl:items-stretch">
              <div className="min-w-0 flex-1">
                {/* Sin clases todavía es «está llegando»; sin clases con la
                    lista ya leída es «no hay ninguna que coincida». Son dos
                    pantallas distintas y por eso se preguntan en este orden. */}
                {cargando && cursos.length === 0 ? (
                  <GrillaCursosEsqueleto />
                ) : visibles.length === 0 ? (
                  <EstadoVacio
                    titulo="No encontramos cursos"
                    descripcion="Probá restableciendo los filtros para volver a ver todas tus clases."
                    accion="Restablecer filtros"
                    onAccion={() => {
                      setAvance(null)
                      setPeriodo('Todos los periodos')
                    }}
                  />
                ) : (
                  /* Las columnas se cuentan solas a partir del ancho disponible,
                     así la tarjeta ronda los 440px del diseño en cualquier
                     pantalla. `min(360px,100%)` evita que desborde en móvil. */
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-5">
                    {visibles.map(curso => (
                      <TarjetaCurso key={curso.id} curso={curso} />
                    ))}
                  </div>
                )}
              </div>

              <ActividadesSemanales className="w-full xl:h-full xl:w-[400px] xl:shrink-0" />
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/* ── Piezas ──────────────────────────────────────────────────────────── */

/**
 * Píldora de filtro. Apagada va con borde y texto gris; encendida se rellena
 * con el contenedor de marca y el texto toma el acento.
 */
function Pildora({
  activa,
  onClick,
  children,
}: {
  activa: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        activa
          ? 'bg-primary-container text-primary'
          : 'border border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}

/** Desplegable de periodo: se cierra con Escape, al elegir o al pulsar fuera. */
function SelectorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (v: Periodo) => void }) {
  const [abierto, setAbierto] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setAbierto(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [abierto])

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAbierto(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className="flex h-9 min-w-[236px] items-center justify-between gap-3 rounded-[7px] border border-outline-variant bg-surface px-4 py-2 shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="text-sm font-normal leading-5 text-on-surface-variant">Filtrar por:</span>
        {/* El valor elegido va en negrita: es lo que se lee de un vistazo. */}
        <span className="truncate text-sm font-semibold leading-5 text-on-surface">{valor}</span>
        <ChevronDown
          size={16}
          strokeWidth={1.33}
          className={`shrink-0 text-on-surface opacity-50 transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`}
        />
      </button>

      <div
        role="listbox"
        className={`absolute right-0 top-full z-50 mt-2 w-full origin-top-right overflow-hidden rounded-[14px] border border-outline-variant bg-surface p-2 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-150 ease-out ${
          abierto ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        {PERIODOS.map(o => {
          const elegida = o === valor
          return (
            <button
              key={o}
              type="button"
              role="option"
              aria-selected={elegida}
              onClick={() => {
                onChange(o)
                setAbierto(false)
              }}
              /* La opción vigente toma el acento en el texto y en el check. */
              className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium outline-none transition-colors hover:bg-surface-container ${
                elegida ? 'text-primary' : 'text-on-surface'
              }`}
            >
              {o}
              {elegida && <Check size={14} strokeWidth={2} className="shrink-0 text-primary" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
