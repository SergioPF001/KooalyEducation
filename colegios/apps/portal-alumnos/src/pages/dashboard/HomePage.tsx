import { useState, useRef, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { User, ChevronDown, Check, Video } from 'lucide-react'
import TopNavBar from '../../components/layout/TopNavBar'
import ActividadesSemanales from '../../components/dashboard/ActividadesSemanales'
import TagEnVivo from '../../components/curso/TagEnVivo'
import { GrillaCursosEsqueleto } from '../../components/esqueletos/Cursos'
import { CarteleraDelPortal, EstadoCarga, EstadoVacio } from '@kooaly/api'
import { useCursosInicio } from '../../datos'
import { rutaCurso } from '../../data/cursos'

/* La forma la fija el hook que la construye; repetirla aquí sería una segunda
   definición que se desincroniza en cuanto cambie una de las dos. */
type Curso = ReturnType<typeof useCursosInicio>['cursos'][number]

/* ── Filtros ─────────────────────────────────────────────────────────── */

/**
 * Accesos a las tres secciones académicas. «Cursos» es esta misma página; las
 * otras dos llevan a las páginas que ya existen en el rail lateral, así que
 * son enlaces y no pestañas de contenido.
 */
const PESTANAS = [
  { rotulo: 'Cursos', to: '/home' },
  { rotulo: 'Tareas', to: '/tareas' },
  { rotulo: 'Notas', to: '/notas' },
] as const

/** «Todos» no filtra: es el estado neutro del par. */
type Modalidad = 'En vivo' | 'Todos'
type Avance = 'Cursando' | 'Finalizado'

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

/** Un curso es «en vivo» mientras tenga clases sincrónicas por delante. */
const esEnVivo = (c: Curso) => c.estado === 'En Vivo'
const estaFinalizado = (c: Curso) => c.estado === 'Terminado' || c.progreso >= 100

export default function HomePage() {
  // Los dos grupos de píldoras son excluyentes dentro de sí y se apagan al
  // volver a pulsarlos; `null` es «sin filtrar por esto».
  const [modalidad, setModalidad] = useState<Modalidad>('Todos')
  const { cursos, cargando, error, recargar } = useCursosInicio()
  const [avance, setAvance] = useState<Avance | null>('Cursando')
  const [periodo, setPeriodo] = useState<Periodo>('Periodo actual')

  const visibles = useMemo(() => {
    const anio = anioDelPeriodo(periodo)

    return (
      cursos
        .filter(c => {
          if (modalidad === 'En vivo' && !esEnVivo(c)) return false
          if (avance === 'Cursando' && estaFinalizado(c)) return false
          if (avance === 'Finalizado' && !estaFinalizado(c)) return false
          if (anio !== null && c.anio !== anio) return false
          return true
        })
        // Lo que se está transmitiendo ahora encabeza la lista; el resto
        // conserva el orden de matrícula.
        .sort((a, b) => Number(!!b.enVivo) - Number(!!a.enVivo) || a.inscripcion - b.inscripcion)
    )
  }, [cursos, modalidad, avance, periodo])

  /** Alterna una píldora: pulsarla ya activa la apaga. */
  const alternar = <T,>(actual: T | null, valor: T, set: (v: T | null) => void) =>
    set(actual === valor ? null : valor)

  return (
    <div className="bg-background text-on-background h-screen flex overflow-hidden">

      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-background">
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
              que="tus cursos"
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
                <div className="flex items-center gap-2">
                  <Pildora activa={modalidad === 'En vivo'} onClick={() => setModalidad('En vivo')}>
                    {/* Punto latiendo: el halo exterior es el que se expande */}
                    <span className="relative flex h-[7px] w-[7px] shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-error opacity-60 motion-reduce:animate-none" />
                      <span className="relative inline-flex h-[7px] w-[7px] rounded-full bg-error" />
                    </span>
                    En vivo
                  </Pildora>

                  <Pildora activa={modalidad === 'Todos'} onClick={() => setModalidad('Todos')}>
                    Todos
                  </Pildora>
                </div>

                <div aria-hidden className="mx-1 h-5 w-px bg-outline-variant" />

                <div className="flex items-center gap-2">
                  <Pildora
                    activa={avance === 'Cursando'}
                    onClick={() => alternar(avance, 'Cursando', setAvance)}
                  >
                    Cursando
                  </Pildora>
                  <Pildora
                    activa={avance === 'Finalizado'}
                    onClick={() => alternar(avance, 'Finalizado', setAvance)}
                  >
                    Finalizado
                  </Pildora>
                </div>
              </div>

              <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
            </div>

            {/* ── Tarjetas + actividades ───────────────────────────
                La grilla ocupa lo que queda a la izquierda y el panel de
                actividades toma la columna derecha, del mismo ancho que una
                tarjeta. Por debajo de xl se apilan. */}
            <div className="flex flex-col gap-5 pt-8 xl:min-h-0 xl:flex-1 xl:flex-row xl:items-stretch">
              <div className="min-w-0 flex-1">
                {/* Sin cursos todavía es «está llegando»; sin cursos con la
                    lista ya leída es «no hay ninguno que coincida». Son dos
                    pantallas distintas y por eso se preguntan en este orden. */}
                {cargando && cursos.length === 0 ? (
                  <GrillaCursosEsqueleto />
                ) : visibles.length === 0 ? (
                  <EstadoVacio
                    titulo={modalidad === 'En vivo' ? 'No tenés cursos en vivo' : 'No encontramos cursos'}
                    descripcion={modalidad === 'En vivo'
                      ? 'Cuando una clase esté transmitiéndose, vas a poder entrar desde acá.'
                      : 'Probá restableciendo los filtros para volver a ver todos tus cursos.'}
                    accion={modalidad === 'En vivo' ? 'Ver todos los cursos' : 'Restablecer filtros'}
                    onAccion={() => {
                      setModalidad('Todos')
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

/**
 * Tarjeta de curso. `tarjeta-realce` es el gesto compartido del portal: sube
 * un par de píxeles y baja una sombra más marcada mientras el mouse está
 * encima, y se desactiva solo si el sistema pide menos movimiento.
 *
 * Con una clase transmitiéndose la tarjeta no cambia de forma: mantiene la
 * misma estructura y solo suma el distintivo de «en vivo», el acceso a la
 * reunión y un degradado que la despega del resto de la grilla.
 */
function TarjetaCurso({ curso }: { curso: Curso }) {
  const finalizado = estaFinalizado(curso)
  const enVivo = curso.enVivo

  return (
    <Link
      to={rutaCurso(curso.id)}
      /* El canto lo dibuja un filete gris delgado, sin sombra en reposo; la
         sombra solo aparece al pasar el mouse (`tarjeta-realce`). En vivo se
         enciende `aura-en-vivo`: el azul de marca desenfocado y en movimiento
         arriba, que baja hasta el blanco de la tarjeta. El detalle vive en el
         sistema (index.css) porque lo comparte con la cabecera del curso. */
      className={`tarjeta-realce group flex flex-col rounded-3xl border border-outline-variant bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        enVivo ? 'aura-en-vivo' : ''
      }`}
    >
      {/* Estado */}
      <div className="flex min-h-6 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-[26px] shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low px-3 text-xs font-semibold leading-3 text-on-surface-variant">
            {finalizado ? 'Finalizada' : 'En cursada'}
          </span>

          {enVivo && <TagEnVivo />}
        </span>

        {enVivo && <BotonUnirse enVivo={enVivo} />}
      </div>

      {/* Título */}
      <h3 className="line-clamp-2 pt-2.5 text-[18px] font-semibold leading-[23.4px] text-on-surface">
        {curso.titulo}
      </h3>

      {/* Progreso — empuja el pie al fondo para que todas las tarjetas cierren igual */}
      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <p className="text-xs font-medium leading-4 text-on-surface">
          {enVivo ? enVivo.franja : finalizado ? 'Completado' : `Cursando ${curso.progreso}%`}
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-action transition-[width] duration-500 ease-out"
            style={{ width: `${curso.progreso}%` }}
          />
        </div>
      </div>

      {/* Pie: quién dicta el curso */}
      <div className="pt-6">
        <div className="flex items-center gap-1.5 border-t border-outline-variant/70 pt-[18px]">
          <User size={16} strokeWidth={1.33} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-sm font-medium leading-[21px] text-on-surface-variant">
            {curso.profesor}
          </span>
        </div>
      </div>
    </Link>
  )
}

/**
 * Acceso a la reunión. Vive dentro del enlace de la tarjeta, así que corta la
 * propagación: pulsarlo entra a la clase y no al curso.
 */
function BotonUnirse({ enVivo }: { enVivo: { franja: string; url: string } }) {
  const listo = enVivo.url.length > 0

  return (
    <button
      type="button"
      disabled={!listo}
      title={listo ? 'Unirse a la clase en vivo' : 'El docente todavía no publicó el enlace'}
      onClick={e => {
        e.preventDefault()
        e.stopPropagation()
        window.open(enVivo.url, '_blank', 'noreferrer')
      }}
      className="flex h-[26px] shrink-0 items-center gap-1.5 rounded-[7px] bg-action px-3 text-xs font-bold leading-3 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Video size={13} strokeWidth={2.25} className="shrink-0" />
      Unirte
    </button>
  )
}
