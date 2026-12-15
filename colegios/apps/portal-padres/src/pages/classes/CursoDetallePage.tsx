import { Fragment, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import {
  BookOpen,
  ClipboardList,
  ClipboardCheck,
  Check,
  CircleCheck,
  Circle,
  ChevronDown,
  Clock,
  ClockAlert,
  FileText,
  Headphones,
  Lock,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import {
  api,
  EstadoCarga,
  EstadoVacio,
  formatoPeso,
  useAhora,
  useConsulta,
  useRefrescoVisible,
  VistaPreviaArchivo,
} from '@kooaly/api'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { useChild } from '../../context/child-context'
import { useCursosInicioDelHijo } from '../../datos'

const FILTROS = ['Contenido', 'Tareas', 'Evaluaciones', 'Anuncios'] as const
type Filtro = (typeof FILTROS)[number]
type Seleccion = {
  tipo: 'leccion' | 'actividad' | 'anuncio'
  id: string
  icono: LucideIcon
  etiqueta: string
  titulo: string
  detalle: string
}

const TRANSICION =
  'transition-[padding,width,margin,opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
const SANGRIA_ABIERTA = 'px-6'
const SANGRIA_CERRADA = 'px-6 lg:px-[max(1.5rem,calc((100%_-_1440px)/2))]'

/**
 * Vista de solo lectura del curso para el apoderado.
 *
 * Comparte el marco del curso del alumno (cabecera, temario y lector), pero
 * no ofrece entregas ni intentos: el padre puede acompañar el avance sin
 * ejecutar acciones que corresponden exclusivamente al estudiante.
 */
export default function CursoDetallePage() {
  const { asignacionId = '' } = useParams()
  const ahora = useAhora()
  const { selectedChildId, hijoActivo } = useChild()
  const {
    cursos,
    cargando: cargandoCursos,
    error: errorCursos,
    recargar: recargarCursos,
  } = useCursosInicioDelHijo(selectedChildId)
  /* La consulta conserva su último resultado para una recarga ordinaria. Al
     cambiar de hijo, sin embargo, ese resultado pertenece a otro contexto y
     no debe poder abrir el curso ni disparar peticiones de su temario. */
  const curso = cargandoCursos ? undefined : cursos.find(c => c.id === asignacionId)
  const propio = curso?.id ?? null
  const [filtro, setFiltro] = useState<Filtro>('Contenido')
  const [panelAbierto, setPanelAbierto] = useState(true)
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)
  const [cursoDeSeleccion, setCursoDeSeleccion] = useState<string | null>(null)
  const [modulosAbiertos, setModulosAbiertos] = useState<Record<string, boolean>>({})

  /* Solo se consultan piezas de una asignación que pertenezca al hijo activo.
     La comprobación de alcance vuelve a ocurrir en el servidor; esto evita
     peticiones inútiles si se pega una URL de otro curso. */
  const temario = useConsulta(
    senal => (propio ? api.temario(propio, senal) : Promise.resolve([])),
    [propio],
    { temas: ['contenido'] },
  )
  const actividades = useConsulta(
    senal => (propio ? api.resumenDeActividades(propio, senal) : Promise.resolve([])),
    [propio],
    { temas: ['actividades', 'calificacion'] },
  )
  /* Cómo va el hijo en cada actividad —si entregó, si ya tiene nota—, para la
     etiqueta de su tarjeta. Una sola consulta para todo el curso, no una por
     tarjeta. Si falla, las etiquetas se quedan con lo que dicen las fechas. */
  const seguimiento = useConsulta(
    senal =>
      propio && selectedChildId
        ? api.notasPorActividad(selectedChildId, propio, senal)
        : Promise.resolve([]),
    [propio, selectedChildId],
    { temas: ['actividades', 'entregas', 'calificacion'] },
  )
  const seguimientoPorActividad = useMemo(
    () => new Map((seguimiento.datos ?? []).map(n => [n.actividadId, n])),
    [seguimiento.datos],
  )
  const anuncios = useConsulta(
    senal => (propio ? api.resumenDeAnuncios(propio, senal) : Promise.resolve([])),
    [propio],
    { temas: ['contenido'] },
  )

  /* Mientras no haya una elección manual para el curso actual, el lector
     muestra su primera lección. Así no se necesita una pantalla intermedia ni
     un efecto que fuerce un segundo render después de cargar el temario. */
  const primeraLeccion = useMemo(() => {
    const unidad = (temario.datos ?? []).find(item => item.lecciones.length > 0)
    const leccion = unidad?.lecciones[0]
    return unidad && leccion ? { unidad, leccion } : null
  }, [temario.datos])
  const seleccionInicial = useMemo<Seleccion | null>(() => {
    if (!primeraLeccion) return null
    return {
      tipo: 'leccion',
      id: primeraLeccion.leccion.id,
      icono: BookOpen,
      etiqueta: 'Lección',
      titulo: primeraLeccion.leccion.titulo,
      detalle: `Bimestre ${primeraLeccion.unidad.numero} · ${primeraLeccion.unidad.titulo}`,
    }
  }, [primeraLeccion])
  const seleccionActual = cursoDeSeleccion === propio ? seleccion : seleccionInicial

  /* El detalle se pide solo al abrir una pieza. Así entrar al curso sigue
     trayendo únicamente el índice y no descarga todos los documentos juntos. */
  const bloquesLeccion = useConsulta(
    senal =>
      seleccionActual?.tipo === 'leccion'
        ? api.bloquesDeLeccion(seleccionActual.id, senal)
        : Promise.resolve([]),
    [seleccionActual?.tipo, seleccionActual?.id],
    { temas: ['contenido'] },
  )
  const detalleActividad = useConsulta(
    senal =>
      seleccionActual?.tipo === 'actividad'
        ? api.actividad(seleccionActual.id, senal)
        : Promise.resolve(null),
    [seleccionActual?.tipo, seleccionActual?.id],
    { temas: ['actividades', 'calificacion'] },
  )
  const entrega = useConsulta(
    senal =>
      seleccionActual?.tipo === 'actividad' && selectedChildId
        ? api.entregaDeAlumno(seleccionActual.id, selectedChildId, senal)
        : Promise.resolve(null),
    [seleccionActual?.tipo, seleccionActual?.id, selectedChildId],
    { temas: ['entregas', 'calificacion'] },
  )
  const detalleAnuncio = useConsulta(
    senal =>
      seleccionActual?.tipo === 'anuncio' ? api.anuncio(seleccionActual.id, senal) : Promise.resolve(null),
    [seleccionActual?.tipo, seleccionActual?.id],
    { temas: ['contenido'] },
  )

  const releyendo = useRefrescoVisible(
    temario.refrescando || actividades.refrescando || anuncios.refrescando || seguimiento.refrescando,
  )
  const cargandoContenido =
    temario.cargando || actividades.cargando || anuncios.cargando || seguimiento.cargando
  const error = errorCursos ?? temario.error ?? actividades.error ?? anuncios.error

  const resumen = useMemo(
    () => ({
      lecciones: (temario.datos ?? []).reduce((total, unidad) => total + unidad.lecciones.length, 0),
      tareas: (actividades.datos ?? []).filter(a => a.tipo !== 'evaluacion').length,
      evaluaciones: (actividades.datos ?? []).filter(a => a.tipo === 'evaluacion').length,
      anuncios: (anuncios.datos ?? []).length,
    }),
    [temario.datos, actividades.datos, anuncios.datos],
  )

  const seleccionar = (siguiente: Seleccion) => {
    setSeleccion(siguiente)
    setCursoDeSeleccion(propio)
  }
  const modulosVisibles = primeraLeccion && cursoDeSeleccion !== propio
    ? { [primeraLeccion.unidad.id]: true, ...modulosAbiertos }
    : modulosAbiertos

  if (!cargandoCursos && !curso) return <Navigate to="/home" replace />

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background pb-20 md:pb-0">
          {error && (
            <div className={`shrink-0 pb-3 ${panelAbierto ? SANGRIA_ABIERTA : SANGRIA_CERRADA}`}>
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={() => {
                  recargarCursos()
                  temario.recargar()
                  actividades.recargar()
                  anuncios.recargar()
                }}
                que="el curso"
              />
            </div>
          )}

          <header
            className={`flex shrink-0 items-center gap-3 py-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTA : SANGRIA_CERRADA
            }`}
          >
            <button
              type="button"
              onClick={() => setPanelAbierto(v => !v)}
              aria-label={panelAbierto ? 'Ocultar el temario' : 'Mostrar el temario'}
              title={panelAbierto ? 'Ocultar el temario' : 'Mostrar el temario'}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary lg:flex"
            >
              {panelAbierto ? (
                <PanelLeftClose size={18} strokeWidth={1.75} />
              ) : (
                <PanelLeftOpen size={18} strokeWidth={1.75} />
              )}
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <h1 className="min-w-0 truncate text-2xl font-semibold leading-8 text-on-surface">
                {curso?.titulo ?? 'Curso'}
              </h1>
              <span className="hidden shrink-0 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-primary sm:inline-flex">
                Solo lectura
              </span>
            </div>
          </header>

          <div
            className={`flex min-h-0 flex-1 overflow-hidden pb-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTA : SANGRIA_CERRADA
            }`}
          >
            <aside
              className={`flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-low dark:bg-background ${TRANSICION} ${
                panelAbierto
                  ? 'lg:mr-5 lg:w-[440px] lg:opacity-100'
                  : 'lg:mr-0 lg:w-0 lg:invisible lg:opacity-0'
              }`}
            >
              <div className="flex shrink-0 items-start gap-2 overflow-x-auto border-b border-outline-variant bg-surface py-2 pl-4 pr-2">
                {FILTROS.map(opcion => {
                  const activo = filtro === opcion
                  return (
                    <button
                      key={opcion}
                      type="button"
                      onClick={() => setFiltro(opcion)}
                      aria-pressed={activo}
                      className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold leading-4 outline-none transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-95 focus-visible:ring-2 focus-visible:ring-primary ${
                        activo
                          ? 'border border-transparent bg-primary-container text-primary'
                          : 'border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                      }`}
                    >
                      {opcion}
                    </button>
                  )
                })}
              </div>

              <div className="scroll-con-flechas mb-1.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3">
                {cargandoContenido || releyendo ? (
                  <TemarioEsqueleto />
                ) : (
                  <PlanDelCurso
                    filtro={filtro}
                    temario={temario.datos ?? []}
                    actividades={actividades.datos ?? []}
                    seguimiento={seguimientoPorActividad}
                    ahora={ahora}
                    anuncios={anuncios.datos ?? []}
                    seleccion={seleccionActual}
                    onSeleccionar={seleccionar}
                    abiertos={modulosVisibles}
                    onAlternarModulo={id =>
                      setModulosAbiertos(prev => ({ ...prev, [id]: !prev[id] }))
                    }
                  />
                )}
              </div>
            </aside>

            <section className="hidden min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface lg:flex">
              <div className="scroll-con-flechas mb-3 mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {seleccionActual ? (
                  <VistaSeleccion
                    seleccion={seleccionActual}
                    nombreHijo={hijoActivo?.nombre ?? 'El estudiante'}
                    bloques={bloquesLeccion.datos ?? []}
                    cargandoBloques={bloquesLeccion.cargando}
                    errorBloques={bloquesLeccion.error}
                    actividad={detalleActividad.datos}
                    cargandoActividad={detalleActividad.cargando || entrega.cargando}
                    errorActividad={detalleActividad.error ?? entrega.error}
                    entrega={entrega.datos}
                    anuncio={detalleAnuncio.datos}
                    cargandoAnuncio={detalleAnuncio.cargando}
                    errorAnuncio={detalleAnuncio.error}
                    ahora={ahora}
                  />
                ) : (
                  <ResumenCurso
                    curso={curso}
                    nombreHijo={hijoActivo?.nombre ?? 'el estudiante'}
                    resumen={resumen}
                  />
                )}
              </div>

            </section>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

function PlanDelCurso({
  filtro,
  temario,
  actividades,
  seguimiento,
  ahora,
  anuncios,
  seleccion,
  onSeleccionar,
  abiertos,
  onAlternarModulo,
}: {
  filtro: Filtro
  temario: Awaited<ReturnType<typeof api.temario>>
  actividades: Awaited<ReturnType<typeof api.resumenDeActividades>>
  seguimiento: Map<string, SeguimientoActividad>
  ahora: Date
  anuncios: Awaited<ReturnType<typeof api.resumenDeAnuncios>>
  seleccion: Seleccion | null
  onSeleccionar: (siguiente: Seleccion) => void
  abiertos: Record<string, boolean>
  onAlternarModulo: (id: string) => void
}) {
  /* El índice tiene exactamente la misma estructura que el del alumno: una
     pieza conserva el `unidadId` con el que fue creada, por eso una tarea,
     evaluación o anuncio siempre queda debajo de su bimestre y no al final
     de una lista global. */
  const piezas: PiezaDelPadre[] = [
    ...actividades.map(actividad => ({
      tipo: actividad.tipo === 'evaluacion' ? 'evaluacion' as const : 'tarea' as const,
      unidadId: actividad.unidadId,
      actividad,
    })),
    ...anuncios.map(anuncio => ({ tipo: 'anuncio' as const, unidadId: anuncio.unidadId, anuncio })),
  ]
  const unidadesConocidas = new Set(temario.map(unidad => unidad.id))
  const grupos = [
    ...temario.map(unidad => ({
      clave: unidad.id,
      rotulo: `Bimestre ${unidad.numero}`,
      unidad,
      piezas: piezas.filter(pieza => pieza.unidadId === unidad.id),
    })),
    ...(() => {
      const sueltas = piezas.filter(pieza => !pieza.unidadId || !unidadesConocidas.has(pieza.unidadId))
      return sueltas.length ? [{ clave: 'sin-bimestre', rotulo: 'Otros', unidad: null, piezas: sueltas }] : []
    })(),
  ]
  const coincideFiltro = (pieza: PiezaDelPadre) =>
    (filtro === 'Contenido' && pieza.tipo !== 'anuncio') ||
    (filtro === 'Tareas' && pieza.tipo === 'tarea') ||
    (filtro === 'Evaluaciones' && pieza.tipo === 'evaluacion') ||
    (filtro === 'Anuncios' && pieza.tipo === 'anuncio')
  const hayContenido =
    (filtro === 'Contenido' && temario.length > 0) ||
    grupos.some(grupo => grupo.piezas.some(coincideFiltro))
  const gruposVisibles =
    filtro === 'Contenido'
      ? grupos
      : grupos.filter(grupo => grupo.piezas.some(coincideFiltro))

  const pieza = (item: PiezaDelPadre) => {
    if (item.tipo === 'anuncio') {
      return (
        <TarjetaAnuncioPadre
          key={item.anuncio.id}
          anuncio={item.anuncio}
          activa={seleccion?.id === item.anuncio.id}
          onClick={() =>
            onSeleccionar({
              tipo: 'anuncio',
              id: item.anuncio.id,
              icono: Megaphone,
              etiqueta: 'Anuncio',
              titulo: item.anuncio.titulo,
              detalle: 'Aviso publicado para el curso por su docente.',
            })
          }
        />
      )
    }

    const esEvaluacion = item.tipo === 'evaluacion'
    return (
      <TarjetaActividadPadre
        key={item.actividad.id}
        tipo={item.tipo}
        actividad={item.actividad}
        estado={estadoDeActividad(item.actividad, seguimiento.get(item.actividad.id), ahora)}
        activa={seleccion?.id === item.actividad.id}
        onClick={() =>
          onSeleccionar({
            tipo: 'actividad',
            id: item.actividad.id,
            icono: esEvaluacion ? FileText : ClipboardList,
            etiqueta: esEvaluacion ? 'Evaluación' : 'Tarea',
            titulo: item.actividad.titulo,
            detalle: esEvaluacion
              ? 'Evaluación del curso.'
              : 'Actividad asignada al estudiante.',
          })
        }
      />
    )
  }

  if (!hayContenido) {
    return (
      <EstadoVacio
        titulo="Aún no hay material"
        descripcion="El contenido publicado por el docente aparecerá aquí."
        compacto
      />
    )
  }

  return (
    <>
      {gruposVisibles.map((grupo, indice) => {
        const visibles = grupo.piezas.filter(coincideFiltro)

        return (
          <Fragment key={grupo.clave}>
            {filtro === 'Contenido' ? (
              grupo.unidad ? (
                <TarjetaModuloPadre
                  unidad={grupo.unidad}
                  abierto={!!abiertos[grupo.unidad.id]}
                  activoId={seleccion?.tipo === 'leccion' ? seleccion.id : undefined}
                  onAlternar={() => onAlternarModulo(grupo.unidad!.id)}
                  onLeccion={leccion =>
                    onSeleccionar({
                      tipo: 'leccion',
                      id: leccion.id,
                      icono: BookOpen,
                      etiqueta: 'Lección',
                      titulo: leccion.titulo,
                      detalle: `Bimestre ${grupo.unidad!.numero} · ${grupo.unidad!.titulo}`,
                    })
                  }
                />
              ) : (
                <RotuloModuloPadre rotulo={grupo.rotulo} />
              )
            ) : (
              <RotuloModuloPadre rotulo={grupo.rotulo} />
            )}
            {visibles.map(pieza)}
            {indice < gruposVisibles.length - 1 && <SeparadorBimestrePadre />}
          </Fragment>
        )
      })}
    </>
  )
}

type PiezaDelPadre =
  | {
      tipo: 'tarea' | 'evaluacion'
      unidadId: string | null
      actividad: Awaited<ReturnType<typeof api.resumenDeActividades>>[number]
    }
  | {
      tipo: 'anuncio'
      unidadId: string | null
      anuncio: Awaited<ReturnType<typeof api.resumenDeAnuncios>>[number]
    }

function RotuloModuloPadre({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex shrink-0 items-center gap-3 pt-1">
      <span className="shrink-0 text-sm font-normal leading-5 text-on-surface-variant">{rotulo}</span>
      <span aria-hidden className="h-px flex-1 bg-outline-variant" />
    </div>
  )
}

function SeparadorBimestrePadre() {
  return (
    <div aria-hidden className="my-1 flex shrink-0 justify-center">
      <span className="h-0.5 w-[304px] max-w-full rounded-full bg-outline-variant" />
    </div>
  )
}

/** Copia visual de la tarjeta de bimestre del portal de alumnos. */
function TarjetaModuloPadre({
  unidad,
  abierto,
  activoId,
  onAlternar,
  onLeccion,
}: {
  unidad: Awaited<ReturnType<typeof api.temario>>[number]
  abierto: boolean
  activoId?: string
  onAlternar: () => void
  onLeccion: (leccion: Awaited<ReturnType<typeof api.temario>>[number]['lecciones'][number]) => void
}) {
  const completadas = unidad.lecciones.filter(leccion => leccion.estado === 'completada').length
  const avance = unidad.lecciones.length ? completadas / unidad.lecciones.length : 0

  return (
    <div
      className={`group shrink-0 overflow-hidden rounded-2xl bg-surface transition-[box-shadow,background-color] duration-200 dark:bg-surface-container-lowest ${
        abierto
          ? 'shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10),0_0_0_1px_var(--color-brand-a30)]'
          : 'shadow-sm hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low'
      }`}
    >
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        className={`flex w-full items-center gap-2.5 px-3.5 py-3 text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-primary ${
          abierto
            ? 'bg-surface-container-low'
            : 'bg-surface group-hover:bg-surface-container-low dark:bg-surface-container-lowest dark:group-hover:bg-surface-container-low'
        }`}
      >
        <AnilloAvance valor={avance} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold leading-4 text-on-surface-variant">Bimestre {unidad.numero}</span>
          <span className="block truncate text-sm font-bold leading-5 text-on-surface">{unidad.titulo}</span>
        </span>
        <ChevronDown
          size={20}
          strokeWidth={1.67}
          className={`shrink-0 text-on-surface-variant transition-transform duration-300 ${abierto ? 'rotate-180' : ''}`}
        />
      </button>

      <div className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="flex flex-col gap-0.5 border-t border-outline-variant/70 px-3.5 pb-3.5 pt-1.5">
            {unidad.lecciones.map(leccion => (
              <button
                key={leccion.id}
                type="button"
                onClick={() => onLeccion(leccion)}
                className={`flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                  leccion.id === activoId ? 'bg-outline-variant' : 'hover:bg-surface-container'
                }`}
              >
                {leccion.estado === 'completada' ? (
                  <Check size={16} strokeWidth={2.5} className="shrink-0 text-success" />
                ) : (
                  <Circle size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                )}
                <span className={`min-w-0 flex-1 truncate text-sm font-medium leading-[18.2px] ${
                  leccion.id === activoId ? 'text-on-surface' : 'text-on-surface-variant'
                }`}>
                  {leccion.titulo}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function AnilloAvance({ valor }: { valor: number }) {
  const radio = 8.75
  const circunferencia = 2 * Math.PI * radio
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 -rotate-90" aria-hidden>
      <circle cx="12" cy="12" r={radio} fill="none" strokeWidth="2.5" className="stroke-outline-variant" />
      <circle
        cx="12"
        cy="12"
        r={radio}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="stroke-success transition-[stroke-dashoffset] duration-500"
        strokeDasharray={circunferencia}
        strokeDashoffset={circunferencia * (1 - valor)}
      />
    </svg>
  )
}

type SeguimientoActividad = Awaited<ReturnType<typeof api.notasPorActividad>>[number]

type EstadoActividad = 'No habilitada' | 'Sin entregar' | 'Pendiente' | 'Entregada' | 'Corregida'

/**
 * Cómo va el hijo en una actividad, con la misma regla y las mismas palabras
 * que ve el alumno en su curso (portal-alumnos, `aEntrega` en datos/curso.ts):
 * primero lo que ya hizo —corregida, entregada—, después lo que dicen las
 * fechas —todavía no abre, ya cerró sin entrega, o sigue abierta—.
 */
function estadoDeActividad(
  actividad: Awaited<ReturnType<typeof api.resumenDeActividades>>[number],
  seguimiento: SeguimientoActividad | undefined,
  ahora: Date,
): EstadoActividad {
  if (seguimiento && (seguimiento.nota !== null || seguimiento.estado === 'corregida')) return 'Corregida'
  if (seguimiento && (seguimiento.estado === 'entregada' || seguimiento.estado === 'tarde')) return 'Entregada'
  if (actividad.abreEn && new Date(actividad.abreEn) > ahora) return 'No habilitada'
  if (actividad.cierraEn && new Date(actividad.cierraEn) < ahora) return 'Sin entregar'
  return 'Pendiente'
}

/* Un tono por estado, el mismo del portal del alumno: gris apagado si aún no
   se habilita, rojo si venció sin entregar, gris normal si está por entregar,
   ámbar mientras se revisa y verde ya corregida. */
const TONO_ESTADO: Record<EstadoActividad, string> = {
  'No habilitada': 'bg-surface-container text-on-surface-variant',
  'Sin entregar': 'bg-error-container text-on-error-container',
  Pendiente: 'bg-surface-container text-on-surface',
  Entregada: 'bg-warning-container text-on-warning-container',
  Corregida: 'bg-success-container text-on-success-container',
}

function TarjetaActividadPadre({
  actividad,
  tipo,
  estado,
  activa,
  onClick,
}: {
  actividad: Awaited<ReturnType<typeof api.resumenDeActividades>>[number]
  tipo: 'tarea' | 'evaluacion'
  estado: EstadoActividad
  activa: boolean
  onClick: () => void
}) {
  const esEvaluacion = tipo === 'evaluacion'
  const Icono = esEvaluacion ? ClipboardCheck : FileText
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? 'border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]'
          : 'border-transparent shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Icono size={17} strokeWidth={1.24} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">{actividad.titulo}</span>
        </span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${TONO_ESTADO[estado]}`}>{estado}</span>
      </div>
      <div aria-hidden className="h-px w-full bg-outline-variant" />
      <div className="flex w-full items-center gap-2">
        <Clock size={14} strokeWidth={1.02} className="shrink-0 text-on-surface-variant" />
        <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">{fechaCierre(actividad.cierraEn)}</span>
      </div>
    </button>
  )
}

function TarjetaAnuncioPadre({
  anuncio,
  activa,
  onClick,
}: {
  anuncio: Awaited<ReturnType<typeof api.resumenDeAnuncios>>[number]
  activa: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? 'border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]'
          : 'border-outline-variant shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:border-transparent dark:shadow-none dark:hover:bg-surface-container-low'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Megaphone size={17} strokeWidth={1.24} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">{anuncio.titulo}</span>
        </span>
        {!anuncio.leido && <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold leading-3 text-primary">Nuevo</span>}
      </div>
      <div aria-hidden className="h-px w-full bg-outline-variant" />
      <div className="flex w-full items-center gap-2">
        <Clock size={14} strokeWidth={1.02} className="shrink-0 text-on-surface-variant" />
        <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
          Publicado el {new Date(anuncio.publicadoEn ?? anuncio.creadoEn).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}
        </span>
      </div>
    </button>
  )
}

function ResumenCurso({
  curso,
  nombreHijo,
  resumen,
}: {
  curso: ReturnType<typeof useCursosInicioDelHijo>['cursos'][number] | undefined
  nombreHijo: string
  resumen: { lecciones: number; tareas: number; evaluaciones: number; anuncios: number }
}) {
  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center py-8">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] bg-primary-container text-primary">
        <BookOpen size={24} strokeWidth={1.75} />
      </span>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Vista del apoderado</p>
      <h2 className="mt-2 text-3xl font-semibold leading-tight text-on-surface">{curso?.titulo}</h2>
      <p className="mt-3 max-w-xl text-[15px] leading-6 text-on-surface-variant">
        Acompañá el material, las actividades y los anuncios publicados para {nombreHijo}. Las
        acciones de entrega permanecen disponibles únicamente en su portal.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DatoResumen rotulo="Lecciones" valor={resumen.lecciones} />
        <DatoResumen rotulo="Tareas" valor={resumen.tareas} />
        <DatoResumen rotulo="Evaluaciones" valor={resumen.evaluaciones} />
        <DatoResumen rotulo="Anuncios" valor={resumen.anuncios} />
      </div>
    </div>
  )
}

function VistaSeleccion({
  seleccion,
  nombreHijo,
  bloques,
  cargandoBloques,
  errorBloques,
  actividad,
  cargandoActividad,
  errorActividad,
  entrega,
  anuncio,
  cargandoAnuncio,
  errorAnuncio,
  ahora,
}: {
  seleccion: Seleccion
  nombreHijo: string
  bloques: Awaited<ReturnType<typeof api.bloquesDeLeccion>>
  cargandoBloques: boolean
  errorBloques: unknown
  actividad: Awaited<ReturnType<typeof api.actividad>> | null
  cargandoActividad: boolean
  errorActividad: unknown
  entrega: Awaited<ReturnType<typeof api.entregaDeAlumno>>
  anuncio: Awaited<ReturnType<typeof api.anuncio>> | null
  cargandoAnuncio: boolean
  errorAnuncio: unknown
  ahora: Date
}) {
  if (seleccion.tipo === 'leccion') {
    return (
      <LecturaLeccion
        seleccion={seleccion}
        bloques={bloques}
        cargando={cargandoBloques}
        error={errorBloques}
      />
    )
  }

  if (seleccion.tipo === 'anuncio') {
    return (
      <LecturaAnuncio
        seleccion={seleccion}
        anuncio={anuncio}
        cargando={cargandoAnuncio}
        error={errorAnuncio}
      />
    )
  }

  return (
    <LecturaActividad
      seleccion={seleccion}
      nombreHijo={nombreHijo}
      actividad={actividad}
      entrega={entrega}
      cargando={cargandoActividad}
      error={errorActividad}
      ahora={ahora}
    />
  )
}

function LecturaLeccion({
  seleccion,
  bloques,
  cargando,
  error,
}: {
  seleccion: Seleccion
  bloques: Awaited<ReturnType<typeof api.bloquesDeLeccion>>
  cargando: boolean
  error: unknown
}) {
  if (cargando) return <LectorEnCarga />
  if (error) return <LecturaNoDisponible />

  return (
    <article className="flex w-full flex-col p-4">
      <div className="pb-2">
        <EtiquetaPieza etiqueta={seleccion.detalle} />
      </div>
      <h2 className="text-xl font-extrabold leading-8 text-on-surface">{seleccion.titulo}</h2>

      <div className="flex flex-wrap items-center gap-2 pt-[4.7px]">
        <BotonAccionPadre icono={Headphones}>Escuchar</BotonAccionPadre>
        <BotonAccionPadre icono={Sparkles}>Resumir</BotonAccionPadre>
      </div>

      {bloques.length === 0 ? (
        <EstadoVacio
          titulo="Este material todavía no tiene contenido"
          descripcion="El docente aún no agregó contenido a esta lección."
        />
      ) : (
        <div className="flex flex-col gap-[15px] pt-[15px]">
          {bloques.map(bloque => <BloqueMaterial key={bloque.id} bloque={bloque} />)}
        </div>
      )}
    </article>
  )
}

/** Mismo control auxiliar del visor de lecciones de alumnos. */
function BotonAccionPadre({
  icono: Icono,
  children,
}: {
  icono: typeof Headphones
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className="flex h-8 items-center justify-center gap-1.5 rounded-[7px] border border-outline-variant bg-surface px-3 shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Icono size={16} strokeWidth={1.33} className="shrink-0 text-on-surface-variant" />
      <span className="text-xs font-medium leading-4 text-on-surface">{children}</span>
    </button>
  )
}

function LecturaAnuncio({
  seleccion,
  anuncio,
  cargando,
  error,
}: {
  seleccion: Seleccion
  anuncio: Awaited<ReturnType<typeof api.anuncio>> | null
  cargando: boolean
  error: unknown
}) {
  if (cargando || !anuncio) return error ? <LecturaNoDisponible /> : <LectorEnCarga />

  return (
    <article className="flex w-full flex-col gap-3 p-4">
      <EtiquetaPieza etiqueta="Anuncio del docente" />
      <h2 className="text-xl font-extrabold leading-8 text-on-surface">{seleccion.titulo}</h2>
      <p className="text-[13px] leading-5 text-on-surface-variant">
        Publicado el {new Date(anuncio.publicadoEn ?? anuncio.creadoEn).toLocaleDateString('es-PE', {
          day: 'numeric',
          month: 'long',
        })}
      </p>

      <div className="flex flex-col gap-3">
        {bloquesDeAnuncio(anuncio.cuerpo).map((bloque, indice) =>
          bloque.tipo === 'texto' ? (
            <p key={indice} className="whitespace-pre-line text-[15px] leading-6 text-on-surface">
              {bloque.texto}
            </p>
          ) : (
            <VistaPreviaArchivo key={bloque.archivoId} archivo={bloque} alto="h-[min(76vh,860px)]" />
          ),
        )}
      </div>
    </article>
  )
}

function LecturaActividad({
  seleccion,
  nombreHijo,
  actividad,
  entrega,
  cargando,
  error,
  ahora,
}: {
  seleccion: Seleccion
  nombreHijo: string
  actividad: Awaited<ReturnType<typeof api.actividad>> | null
  entrega: Awaited<ReturnType<typeof api.entregaDeAlumno>>
  cargando: boolean
  error: unknown
  ahora: Date
}) {
  if (cargando || !actividad) return error ? <LecturaNoDisponible /> : <LectorEnCarga />

  const esEvaluacion = actividad.tipo === 'evaluacion'
  const textos = textosDeConsigna(actividad.consigna)
  const plazoVencido = !!actividad.cierraEn && new Date(actividad.cierraEn).getTime() < ahora.getTime()
  const estado = !entrega
    ? 'Sin entregar'
    : entrega.nota !== null
      ? 'Calificada'
      : entrega.estado === 'tarde'
        ? 'Entregada tarde'
        : 'Entregada'
  const fecha = entrega?.entregadoEn ? fechaLarga(entrega.entregadoEn) : '—'
  const pasoActual = !entrega ? -1 : entrega.nota !== null ? 4 : entrega.estado === 'pendiente' ? 0 : 1
  const tituloSeguimiento = !entrega
    ? plazoVencido
      ? 'El plazo venció'
      : 'Aún no se ha entregado'
    : entrega.nota !== null
      ? 'Calificación disponible'
      : 'Entrega registrada'

  return (
    <article className="flex w-full flex-col gap-4 p-4">
      <EtiquetaPieza etiqueta={esEvaluacion ? 'Evaluación' : 'Tarea'} />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-semibold leading-9 text-on-surface">{seleccion.titulo}</h2>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${
            !entrega && plazoVencido
              ? 'bg-error-container text-on-error-container'
              : 'bg-surface-container text-on-surface'
          }`}>
            {estado}
          </span>
        </div>
      </div>

      {/* Es el mismo recorrido visual que el alumno ve después de abrir una
          actividad, adaptado a consulta: informa el estado real del hijo,
          pero no expone acciones de entrega ni de reintento. */}
      <section className="flex flex-col rounded-[20px] border border-outline-variant bg-surface shadow-xs">
        <div className="flex items-center gap-2 px-4 py-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            !entrega && plazoVencido
              ? 'bg-error-container text-on-error-container'
              : entrega
                ? 'bg-primary-container text-primary'
                : 'bg-surface-container-highest text-on-surface-variant'
          }`}>
            {!entrega && plazoVencido ? (
              <ClockAlert size={17} strokeWidth={2} />
            ) : entrega ? (
              <Check size={17} strokeWidth={2.5} />
            ) : (
              <Lock size={17} strokeWidth={2} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-semibold leading-[30px] text-on-surface">{tituloSeguimiento}</p>
            <p className="text-[13px] leading-5 text-on-surface-variant">
              {entrega
                ? `${nombreHijo} ${esEvaluacion ? 'ya realizó esta evaluación.' : 'ya envió esta tarea.'}`
                : `${nombreHijo} aún no ha ${esEvaluacion ? 'realizado esta evaluación.' : 'enviado esta tarea.'}`}
            </p>
          </div>
          {entrega?.nota !== null && entrega && (
            <IndicadorNotaPadre nota={entrega.nota} sobre={Number(actividad.puntajeMax) || 20} />
          )}
        </div>

        <div className="flex flex-col gap-4 p-4 pt-1">
          {!entrega && (
            <AvisoEstadoPadre
              vencido={plazoVencido}
              mensaje={
                plazoVencido
                  ? `El plazo cerró ${fechaCierreCompleta(actividad.cierraEn)}.`
                  : `La fecha límite es ${fechaCierreCompleta(actividad.cierraEn)}.`
              }
            />
          )}

          {entrega && <ResumenSeguimientoPadre entrega={entrega} estado={estado} fecha={fecha} />}

          <ProgresoEntregaPadre pasoActual={pasoActual} />
        </div>
      </section>

      <section className="flex flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface shadow-xs">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h3 className="text-xl font-semibold leading-[30px] text-on-surface">Ejercicio</h3>
          <span className="text-[13px] font-medium text-on-surface-variant">{fechaCierre(actividad.cierraEn)}</span>
        </div>
        <div className="flex flex-col gap-3 border-t border-outline-variant px-4 pb-4 pt-4">
          <p className="text-base font-medium leading-6 text-primary">{esEvaluacion ? 'Evaluación' : 'Actividad'}</p>
          <h4 className="text-[18px] font-semibold leading-[22.5px] text-on-surface">{actividad.titulo}</h4>
          {textos.length > 0 ? (
            textos.map((texto, indice) => <p key={indice} className="text-[15px] leading-7 text-on-surface">{texto}</p>)
          ) : (
            <p className="text-[15px] leading-6 text-on-surface-variant">El docente no agregó una consigna escrita.</p>
          )}
        </div>
      </section>

      {entrega && entrega.archivos.length > 0 && (
        <section className="flex flex-col gap-3 rounded-[20px] border border-outline-variant bg-surface p-4 shadow-xs">
          <p className="text-sm font-semibold leading-5 text-on-surface">Archivos enviados por {nombreHijo}</p>
          {entrega.archivos.map(archivo => (
            <VistaPreviaArchivo
              key={archivo.id}
              archivo={{
                id: archivo.id,
                archivoId: archivo.id,
                nombre: archivo.nombre,
                peso: formatoPeso(archivo.bytes),
              }}
              alto="h-[min(52vh,560px)]"
            />
          ))}
        </section>
      )}
    </article>
  )
}

function AvisoEstadoPadre({ vencido, mensaje }: { vencido: boolean; mensaje: string }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-4 ${
      vencido ? 'border-error/30 bg-error-container' : 'border-outline-variant bg-surface-container-low'
    }`}>
      {vencido ? (
        <ClockAlert size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-on-error-container" />
      ) : (
        <Clock size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-on-surface-variant" />
      )}
      <div className="min-w-0">
        <p className={`text-sm font-semibold leading-5 ${vencido ? 'text-on-error-container' : 'text-on-surface'}`}>
          {vencido ? 'Ya no se admiten entregas' : 'Aún puede entregarse desde el portal del alumno'}
        </p>
        <p className={`mt-0.5 text-[13px] leading-5 ${vencido ? 'text-on-error-container' : 'text-on-surface-variant'}`}>{mensaje}</p>
      </div>
    </div>
  )
}

/** Adaptación literal del resumen posterior a entregar del portal de alumnos.
    Cambia el posesivo por el nombre del estudiante y no ofrece acciones. */
function ResumenSeguimientoPadre({
  entrega,
  estado,
  fecha,
}: {
  entrega: NonNullable<Awaited<ReturnType<typeof api.entregaDeAlumno>>>
  estado: string
  fecha: string
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
        <CircleCheck size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5 text-on-surface">Entrega enviada</p>
          <p className="mt-0.5 text-[13px] font-normal leading-5 text-on-surface-variant">
            {entrega.nota !== null
              ? 'La revisión terminó y la calificación ya está disponible.'
              : 'Está en proceso de revisión. La nota todavía no está disponible.'}
          </p>
          <p className="mt-1 text-xs font-normal leading-[18px] text-on-surface-variant">
            Última entrega: {fecha} · {estado}
          </p>
        </div>
      </div>
    </div>
  )
}

const PASOS_ENTREGA_PADRE = [
  { titulo: 'Entregada', pendiente: 'Sin entregar' },
  { titulo: 'Corrección en cola' },
  { titulo: 'Revisión del profesor' },
  { titulo: 'Calificación disponible' },
] as const

function ProgresoEntregaPadre({ pasoActual }: { pasoActual: number }) {
  return (
    <div className="flex min-w-0 items-start overflow-x-auto pb-1">
      {PASOS_ENTREGA_PADRE.map((paso, indice) => {
        const cumplido = indice < pasoActual
        const actual = indice === pasoActual
        const titulo = !cumplido && 'pendiente' in paso ? paso.pendiente : paso.titulo
        return (
          <div key={paso.titulo} className="flex min-w-[125px] flex-1 flex-col gap-2">
            <div className="flex items-center">
              <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${
                cumplido
                  ? 'bg-action'
                  : actual
                    ? 'border-2 border-action bg-surface'
                    : 'border-2 border-outline-variant bg-surface'
              }`}>
                {cumplido && <Check size={11} strokeWidth={3.5} className="text-on-action" />}
                {actual && <span className="h-1.5 w-1.5 rounded-full bg-action" />}
              </span>
              {indice < PASOS_ENTREGA_PADRE.length - 1 && (
                <span className="flex-1 px-0.5"><span className={`block h-[2px] ${cumplido ? 'bg-action' : 'bg-outline-variant'}`} /></span>
              )}
            </div>
            <div className="flex flex-col gap-0.5 pr-3">
              <span className={`text-xs font-semibold leading-4 ${cumplido || actual ? 'text-on-surface' : 'text-on-surface-variant'}`}>{titulo}</span>
              {!cumplido && <span className={`text-[11px] font-medium leading-[15px] ${actual ? 'text-primary' : 'text-on-surface-variant'}`}>{actual ? 'En curso' : 'Pendiente'}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function EtiquetaPieza({ etiqueta }: { etiqueta: string }) {
  return (
    <span className="inline-flex w-fit self-start rounded-full bg-surface-container px-3 py-1 text-[10px] font-bold uppercase leading-3 tracking-[1px] text-on-surface-variant">{etiqueta}</span>
  )
}

/** Mismo lenguaje que el indicador de resultado del portal del alumno: la
    nota es un dato académico, por eso conserva el azul institucional y el
    icono de hoja de calificación, no el verde de un estado de entrega. */
function IndicadorNotaPadre({ nota, sobre }: { nota: number; sobre: number }) {
  return (
    <div className="flex shrink-0 items-center gap-2 text-primary">
      <IconoNotaPadre />
      <span className="leading-none text-left">
        <span className="block text-xs font-bold">Nota</span>
        <span className="mt-1 block text-xl font-extrabold tabular-nums">{formatoNota(nota)}/{formatoNota(sobre)}</span>
      </span>
    </div>
  )
}

function IconoNotaPadre() {
  return (
    <svg viewBox="0 0 40 46" aria-hidden className="h-9 w-8 shrink-0" fill="none">
      <path d="M7 5h20l7 7v28H7zM27 5v8h7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="m12 17 2 2 3-4m-5 10 2 2 3-4m-5 10 2 2 3-4M20 18h9m-9 8h9m-9 8h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 10H1v34h26v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function BloqueMaterial({ bloque }: { bloque: Awaited<ReturnType<typeof api.bloquesDeLeccion>>[number] }) {
  const texto = typeof bloque.contenido.texto === 'string' ? bloque.contenido.texto : ''
  const url = typeof bloque.contenido.url === 'string' ? bloque.contenido.url : ''

  if ((bloque.tipo === 'archivo' || bloque.tipo === 'imagen') && bloque.archivo) {
    /* Los documentos usan la misma altura de lectura del portal de alumnos:
       aprovechan la columna derecha sin convertir el pie del visor en una
       franja desproporcionada. Las imágenes conservan una altura moderada. */
    return (
      <VistaPreviaArchivo
        archivo={{
          id: bloque.archivo.id,
          archivoId: bloque.archivo.id,
          nombre: bloque.archivo.nombre,
          peso: formatoPeso(bloque.archivo.bytes),
        }}
        alto={bloque.tipo === 'imagen' ? 'h-[min(52vh,560px)]' : 'h-[min(76vh,860px)]'}
      />
    )
  }

  if ((bloque.tipo === 'enlace' || bloque.tipo === 'video') && url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="rounded-[12px] bg-surface-container-low px-4 py-3 text-sm font-semibold text-primary outline-none transition-colors hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        {typeof bloque.contenido.titulo === 'string' ? bloque.contenido.titulo : url}
      </a>
    )
  }

  return texto ? <p className="whitespace-pre-line text-[15px] leading-7 text-on-surface">{texto}</p> : null
}

function LectorEnCarga() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 py-8">
      <div className="h-6 w-28 animate-pulse rounded-full bg-surface-container" />
      <div className="h-9 w-3/4 animate-pulse rounded bg-surface-container" />
      <div className="h-4 w-full animate-pulse rounded bg-surface-container" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-surface-container" />
    </div>
  )
}

function LecturaNoDisponible() {
  return (
    <EstadoVacio
      titulo="No se pudo cargar este contenido"
      descripcion="Volvé a intentarlo en unos instantes."
    />
  )
}

function DatoResumen({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-[14px] bg-surface-container-low p-4 shadow-[0_6px_16px_-10px_rgba(0,0,0,0.2)]">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold text-on-surface">{valor}</p>
    </div>
  )
}

function TemarioEsqueleto() {
  return (
    <div className="flex flex-col gap-3" aria-label="Cargando el temario">
      {Array.from({ length: 3 }, (_, indice) => (
        <div key={indice} className="rounded-[14px] bg-surface p-4 shadow-[0_6px_16px_-10px_rgba(0,0,0,0.2)]">
          <div className="h-3 w-20 animate-pulse rounded bg-surface-container-high" />
          <div className="mt-2 h-4 w-3/5 animate-pulse rounded bg-surface-container-high" />
          <div className="mt-5 h-10 animate-pulse rounded-[10px] bg-surface-container" />
        </div>
      ))}
    </div>
  )
}

function fechaCierre(cierraEn: string | null) {
  if (!cierraEn) return 'Sin fecha de cierre'
  return `Cierra el ${new Date(cierraEn).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
  })}`
}

function fechaCierreCompleta(cierraEn: string | null) {
  if (!cierraEn) return 'sin una fecha límite'
  return new Date(cierraEn).toLocaleString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type BloqueAnuncioLeible =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'archivo' | 'imagen'; id: string; archivoId: string; nombre: string; peso: string }

function bloquesDeAnuncio(cuerpo: unknown[]): BloqueAnuncioLeible[] {
  return cuerpo.flatMap<BloqueAnuncioLeible>(parte => {
    if (typeof parte === 'string') return [{ tipo: 'texto', texto: parte }]
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) return []
    const datos = parte as Record<string, unknown>
    if ((datos.tipo === 'texto' || datos.tipo === undefined) && typeof datos.texto === 'string') {
      return [{ tipo: 'texto', texto: datos.texto }]
    }
    if (
      (datos.tipo === 'archivo' || datos.tipo === 'imagen') &&
      typeof datos.archivoId === 'string'
    ) {
      return [{
        tipo: datos.tipo,
        id: datos.archivoId,
        archivoId: datos.archivoId,
        nombre: typeof datos.nombre === 'string' ? datos.nombre : 'Archivo adjunto',
        peso: typeof datos.peso === 'string' ? datos.peso : '',
      }]
    }
    return []
  })
}

function textosDeConsigna(consigna: unknown[]): string[] {
  return consigna.flatMap(parte => {
    if (typeof parte === 'string') return [parte]
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) return []
    const datos = parte as Record<string, unknown>
    return typeof datos.texto === 'string' ? [datos.texto] : []
  })
}

function fechaLarga(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Mantiene decimales solo cuando existen: «20», no «20.0». */
function formatoNota(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace(/\.0$/, '')
}
