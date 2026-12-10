import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  Notebook,
  ClipboardList,
  Settings,
  Search,
  ArrowLeft,
  Users,
  type LucideIcon,
} from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import ActividadesCurso from '../../components/cursos/ActividadesCurso'
import AlumnosCurso from '../../components/cursos/AlumnosCurso'
import NotasCurso from '../../components/cursos/NotasCurso'
import AjustesCurso from '../../components/cursos/AjustesCurso'
import { Esqueleto, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import {
  useAsignacionesDeCurso,
  useCursosExplorador,
  useNominaDeAulas,
} from '../../datos'

/* ────────────────────────────────────────────────────────────
   Ficha del curso: las secciones a la izquierda y el contenido
   de la elegida a la derecha. El curso se gestiona por lo que
   publica y por lo que se le califica, así que la nómina, el
   horario y la asistencia se llevan desde el aula.
   ──────────────────────────────────────────────────────────── */

type Seccion = 'actividades' | 'alumnos' | 'notas' | 'ajustes'

const secciones: { key: Seccion; label: string; icono: LucideIcon }[] = [
  { key: 'actividades', label: 'Actividades', icono: ClipboardList },
  { key: 'alumnos', label: 'Alumnos', icono: Users },
  { key: 'notas', label: 'Notas', icono: Notebook },
  { key: 'ajustes', label: 'Configuración', icono: Settings },
]

export default function CursoConfigPage() {
  const { codigo } = useParams()

  const [seccion, setSeccion] = useState<Seccion>('actividades')
  const [busqueda, setBusqueda] = useState('')
  /** Cambios del tablero; Notas los lee para saber qué ya se calificó. */

  const { cursos, cargando, refrescando, error, recargar } = useCursosExplorador()
  const curso = cursos.find(c => c.codigo === codigo)

  /* Al guardar un nombre o un docente, el catálogo se relee: el gris va sobre
     el nombre y el docente del encabezado —lo único de acá que cambia— y no
     sobre la página. Con una respuesta rápida ni se llega a ver. */
  const releyendoCurso = useRefrescoVisible(refrescando)

  /* Las secciones se buscan por nombre del curso, no por código: es como las
     guarda la asignación aula–curso–docente, y con el código nunca calzaban
     —la lista salía vacía y la pestaña de Alumnos se veía sin nadie—.
     La nómina es la de todas las secciones juntas: un curso dictado en dos
     aulas tiene alumnos en las dos, no solo en la primera. */
  const { secciones: suyas } = useAsignacionesDeCurso(curso?.id)
  const { alumnos: matriculados } = useNominaDeAulas(
    suyas.map(s => ({ id: s.aulaId, nombre: s.aula }))
  )

  if (cargando && !curso) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando error={null} que="el curso" />
      </div>
    )
  }

  if (!curso && error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="el curso" />
      </div>
    )
  }

  // El curso puede no existir si se llegó por URL a mano.
  if (!curso) return <Navigate to="/cursos" replace />

  const activa = secciones.find(s => s.key === seccion) ?? secciones[0]

  return (
    <AppShell title={`Cursos / ${curso.nombre}`} bare>
      {/* `min-h-0` corta acá el alto mínimo del contenido: la página nunca
          se desplaza y el scroll queda dentro del panel de la derecha. */}
      <div className="flex min-h-0 w-full flex-1 flex-col gap-[18px] p-6">
        {/* Encabezado: vuelta atrás, identidad del curso y acciones */}
        <header className="flex shrink-0 flex-wrap items-center gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              to="/cursos"
              aria-label="Volver a Cursos"
              className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </Link>

            <div className="min-w-0">
              {releyendoCurso ? (
                <div role="status" aria-busy className="flex flex-col gap-1.5 py-0.5">
                  <span className="sr-only">Actualizando el curso…</span>
                  <Esqueleto className="h-4 w-48" />
                  <Esqueleto className="h-3 w-64" />
                </div>
              ) : (
                <>
                  <h1 className="truncate text-[15px] font-semibold leading-5 text-on-surface">
                    {curso.nombre}
                  </h1>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
                    {curso.grado} · {curso.codigo} · Docente: {curso.docente}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* El buscador solo aparece donde hay algo que filtrar */}
          {seccion !== 'ajustes' && (
            <div className="relative shrink-0">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                placeholder="Buscar"
                aria-label={seccion === 'actividades' ? 'Buscar actividad' : 'Buscar alumno'}
                className="h-[34px] w-[180px] rounded-[7px] border border-outline-variant bg-surface-container-low pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </div>
          )}
        </header>

        {/* Cuerpo: dos paneles independientes, secciones y contenido */}
        <div className="flex min-h-0 flex-1 flex-col gap-[18px] lg:flex-row">
          <aside className="shrink-0 self-stretch overflow-y-auto rounded-[20px] bg-surface p-[18px] lg:w-[222px]">
            <p className="px-3 pb-2 text-[11px] font-semibold text-on-surface-variant">Gestión</p>

            <ul className="flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
              {secciones.map(({ key, label, icono: Icono }) => {
                const elegida = key === seccion
                return (
                  <li key={key} className="shrink-0 lg:shrink">
                    <button
                      type="button"
                      onClick={() => {
                        setSeccion(key)
                        // Lo buscado en una sección no filtra a la siguiente.
                        setBusqueda('')
                      }}
                      aria-pressed={elegida}
                      className={`flex h-[34px] w-full items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                        elegida
                          ? 'border-outline-variant bg-surface-container text-on-surface'
                          : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                      }`}
                    >
                      <Icono size={15} strokeWidth={1.75} className="shrink-0" />
                      {label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>

          {/* El marco recorta con su radio, así la barra de desplazamiento
              del interior no se sale por las esquinas. */}
          <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-surface">
            {/* Sin padding arriba: es lo que deja el hueco por donde se vería
                pasar el contenido bajo la cabecera fija del calendario. */}
            <div className="flex min-h-0 flex-1 flex-col overflow-auto px-[18px] pb-[18px]">
              {seccion === 'actividades' ? (
                <ActividadesCurso curso={curso} busqueda={busqueda} />
              ) : seccion === 'alumnos' ? (
                <AlumnosCurso curso={curso} alumnos={matriculados} busqueda={busqueda} />
              ) : seccion === 'notas' ? (
                <NotasCurso curso={curso} busqueda={busqueda} />
              ) : seccion === 'ajustes' ? (
                /* La pestaña guarda por su cuenta —nombre, área y el docente
                   de cada aula—; la página solo relee lo que enseña arriba. El
                   código ya no se edita, así que la dirección no cambia. */
                <AjustesCurso curso={curso} onGuardado={recargar} />
              ) : (
                <EnDesarrollo icono={activa.icono} titulo={activa.label} />
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  )
}

/** Marcador de las secciones que todavía no tienen contenido. */
function EnDesarrollo({ icono: Icono, titulo }: { icono: LucideIcon; titulo: string }) {
  return (
    <div className="mt-[18px] flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed border-outline-variant px-6 py-16 text-center">
      <Icono size={22} strokeWidth={1.5} className="text-on-surface-variant" />
      <p className="text-[13px] font-semibold text-on-surface">{titulo}</p>
      <p className="max-w-sm text-xs font-medium text-on-surface-variant">
        Esta sección todavía está en desarrollo.
      </p>
    </div>
  )
}
