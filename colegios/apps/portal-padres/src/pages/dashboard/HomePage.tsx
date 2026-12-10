import { Link } from 'react-router-dom'
import { User } from 'lucide-react'
import { CarteleraDelPortal, EstadoCarga, EstadoVacio, useRefrescoVisible } from '@kooaly/api'
import { GrillaCursosEsqueleto } from '../../components/esqueletos/Pantallas'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { useChild } from '../../context/child-context'
import { useCursosInicioDelHijo } from '../../datos'

/** Opciones académicas del apoderado: son enlaces, no pestañas con contenido duplicado. */
const OPCIONES = [
  { rotulo: 'Cursos', to: '/home' },
  { rotulo: 'Notas', to: '/notas' },
  { rotulo: 'Horario', to: '/horario' },
] as const

type Curso = ReturnType<typeof useCursosInicioDelHijo>['cursos'][number]

/**
 * El inicio del apoderado concentra el catálogo del estudiante seleccionado.
 * Conserva el mismo lenguaje de cursos que el portal del alumno, sin sumar el
 * panel de actividades semanales: el apoderado entra desde aquí a las notas
 * específicas de cada materia.
 */
export default function HomePage() {
  const { selectedChildId } = useChild()
  const { cursos, cargando, refrescando, error, recargar } = useCursosInicioDelHijo(selectedChildId)
  const releyendo = useRefrescoVisible(refrescando)

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="flex min-h-0 w-full flex-1 flex-col px-6 pb-8 pt-5 sm:px-7">
            <EstadoCarga
              cargando={cargando && cursos.length > 0}
              error={error}
              recargar={recargar}
              que="los cursos"
            />

            {/* Los anuncios del colegio: aparecen solo si hay alguno vigente. */}
            <CarteleraDelPortal className="mb-6 xl:w-1/2" />

            {/* Opciones con el filete inferior del inicio académico. */}
            <div className="flex items-center border-b border-outline-variant">
              {OPCIONES.map(({ rotulo, to }) => {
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

            <section aria-label="Cursos" className="pt-6">
              {cargando || releyendo ? (
                <GrillaCursosEsqueleto />
              ) : cursos.length === 0 ? (
                <EstadoVacio
                  titulo={selectedChildId ? 'No hay cursos asignados' : 'Elegí un estudiante'}
                  descripcion={
                    selectedChildId
                      ? 'Los cursos aparecerán aquí cuando se asignen al aula.'
                      : 'Seleccioná un estudiante en la barra superior para ver sus cursos.'
                  }
                />
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-5">
                  {cursos.map(curso => (
                    <TarjetaCurso key={curso.id} curso={curso} />
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/** Tarjeta equivalente a la del alumno; abre las notas de la materia elegida. */
function TarjetaCurso({ curso }: { curso: Curso }) {
  return (
    <Link
      to={`/clases/${curso.id}`}
      className="tarjeta-realce group flex flex-col rounded-3xl border border-outline-variant bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex min-h-6 items-center">
        <span className="flex h-[26px] shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low px-3 text-xs font-semibold leading-3 text-on-surface-variant">
          {curso.finalizado ? 'Finalizada' : 'En cursada'}
        </span>
      </div>

      <h2 className="line-clamp-2 pt-2.5 text-[18px] font-semibold leading-[23.4px] text-on-surface">
        {curso.titulo}
      </h2>

      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <p className="text-xs font-medium leading-4 text-on-surface">
          {curso.finalizado ? 'Completado' : `Cursando ${curso.progreso}%`}
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-action transition-[width] duration-500 ease-out"
            style={{ width: `${curso.progreso}%` }}
          />
        </div>
      </div>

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
