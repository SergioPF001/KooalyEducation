import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen, ChevronDown, Clock, Code2, FlaskConical, GraduationCap, History, Landmark, Palette, Search, Sigma, TrendingUp, type LucideIcon } from 'lucide-react'
import { EstadoCarga, SelectorBimestre, useRefrescoVisible, TITULO_PAGINA } from '@kooaly/api'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import PanelLateral from '../../components/ui/PanelLateral'
/* Los mismos esqueletos que «Mis notas» del alumno: la espera tiene la forma
   de lo que va a llegar, igual en los dos portales. */
import { FilasPanelEsqueleto, NotasEsqueleto, PromedioEsqueleto } from '../../../../portal-alumnos/src/components/esqueletos/Notas'
import { useChild } from '../../context/child-context'
import { slugDe, useCursosInicioDelHijo, useNotasDe } from '../../datos'

/** `calificadoEn`: cuándo se puso la nota (ISO en UTC); ordena «Últimas calificadas». */
type Criterio = { id: string; label: string; nota: number | null; calificadoEn?: string | null }
/** `tareas`: el bloque de tareas calificadas, cuyos «criterios» son las tareas. */
type Competencia = { id: string; label: string; criterios: Criterio[]; tareas?: boolean }
type NotasCurso = { id: string; slug: string; curso: string; area: string; competencias: Competencia[] }
type Logro = { sigla: 'AD' | 'A' | 'B' | 'C'; label: string; clase: string }

const NOTA_MAXIMA = 20
const NOTA_APROBATORIA = 11
const LOGROS: Logro[] = [
  { sigla: 'AD', label: 'Logro destacado', clase: 'bg-tertiary-container text-on-tertiary-container' },
  { sigla: 'A', label: 'Logro esperado', clase: 'bg-primary-container text-on-primary-container' },
  { sigla: 'B', label: 'En proceso', clase: 'bg-warning-container text-on-warning-container' },
  { sigla: 'C', label: 'En inicio', clase: 'bg-error-container text-on-error-container' },
]

const promedio = (valores: (number | null)[]) => {
  const notas = valores.filter((nota): nota is number => nota !== null)
  return notas.length ? Math.round((notas.reduce((total, nota) => total + nota, 0) / notas.length) * 10) / 10 : null
}
const promedioCompetencia = (competencia: Competencia) => promedio(competencia.criterios.map(c => c.nota))
const promedioCurso = (curso: NotasCurso) => promedio(curso.competencias.map(promedioCompetencia))
const etiquetaNota = (nota: number | null) => nota === null ? '—' : Number.isInteger(nota) ? String(nota) : nota.toFixed(1)
const logroDe = (nota: number | null) => nota === null ? null : nota >= 18 ? LOGROS[0] : nota >= 11 ? LOGROS[1] : nota >= 8 ? LOGROS[2] : LOGROS[3]
const logroPorSigla = (sigla: string | null | undefined) => LOGROS.find(logro => logro.sigla === sigla) ?? null

const AREAS: Record<string, { Icono: LucideIcon; clase: string }> = {
  Artes: { Icono: Palette, clase: 'bg-area-artes-container text-area-artes' },
  Matemáticas: { Icono: Sigma, clase: 'bg-area-matematicas-container text-area-matematicas' },
  Ciencias: { Icono: FlaskConical, clase: 'bg-area-ciencias-container text-area-ciencias' },
  Computación: { Icono: Code2, clase: 'bg-area-computacion-container text-area-computacion' },
  'Ciencias Sociales': { Icono: Landmark, clase: 'bg-area-sociales-container text-area-sociales' },
  Comunicación: { Icono: BookOpen, clase: 'bg-area-comunicacion-container text-area-comunicacion' },
}
const NEUTRA = { Icono: GraduationCap, clase: 'bg-surface-container text-on-surface-variant' }
/* El colegio usa los nombres del currículo —«Matemática», «Arte y Cultura»,
   «Ciencia y Tecnología»—: se reconoce cada área por el comienzo del nombre,
   sin tildes ni mayúsculas. «Ciencias Sociales» va antes que «Ciencia». */
const PREFIJOS: [string, string][] = [['ciencias sociales', 'Ciencias Sociales'], ['sociales', 'Ciencias Sociales'], ['matem', 'Matemáticas'], ['arte', 'Artes'], ['ciencia', 'Ciencias'], ['comput', 'Computación'], ['comunic', 'Comunicación']]
const estiloArea = (area: string) => {
  if (AREAS[area]) return AREAS[area]
  const nombre = area.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const clave = PREFIJOS.find(([prefijo]) => nombre.startsWith(prefijo))?.[1]
  return (clave && AREAS[clave]) || NEUTRA
}

export default function NotasPage() {
  const { selectedChildId } = useChild()
  const [params, setParams] = useSearchParams()
  const periodoOverride = params.get('periodo') ?? undefined
  const { cursos: cursosApi, resumen, periodos, periodoId, cargando, refrescando, error, recargar } = useNotasDe(selectedChildId, periodoOverride)
  const { cursos: cursosDelHijo } = useCursosInicioDelHijo(selectedChildId)
  const [busqueda, setBusqueda] = useState('')

  const notasPorCurso = useMemo<NotasCurso[]>(() => cursosApi.map(curso => ({
    id: curso.cursoId,
    slug: slugDe(curso.cursoNombre),
    curso: curso.cursoNombre,
    area: curso.areaNombre,
    competencias: curso.competencias.map(competencia => ({
      id: competencia.id,
      label: competencia.descripcion,
      tareas: competencia.tareas === true,
      criterios: competencia.criterios.map(criterio => ({ id: criterio.id, label: criterio.descripcion, nota: criterio.nota, calificadoEn: criterio.calificadoEn ?? null })),
    })),
  })), [cursosApi])
  const oficialesPorSlug = useMemo(() => new Map(resumen.map(nota => [slugDe(nota.cursoNombre), nota])), [resumen])
  const rutaDeCurso = useCallback((nombre: string) => {
    const curso = cursosDelHijo.find(item => item.curso === nombre)
    return curso ? `/clases/${curso.id}` : '/home'
  }, [cursosDelHijo])
  const cursos = useMemo(() => {
    const consulta = busqueda.trim().toLowerCase()
    if (!consulta) return notasPorCurso
    return notasPorCurso.map(curso => ({
      ...curso,
      competencias: curso.curso.toLowerCase().includes(consulta) ? curso.competencias : curso.competencias.filter(competencia => competencia.label.toLowerCase().includes(consulta) || competencia.criterios.some(criterio => criterio.label.toLowerCase().includes(consulta))),
    })).filter(curso => curso.competencias.length > 0)
  }, [busqueda, notasPorCurso])

  const contenedorRef = useRef<HTMLDivElement>(null)
  const [columnas, setColumnas] = useState(1)
  useEffect(() => {
    const elemento = contenedorRef.current
    if (!elemento) return
    const calcular = () => setColumnas(Math.min(3, Math.max(1, Math.floor((elemento.clientWidth + 20) / 260))))
    calcular()
    const observador = new ResizeObserver(calcular)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])
  const porColumna = useMemo(() => {
    const listas: NotasCurso[][] = Array.from({ length: columnas }, () => [])
    cursos.forEach((curso, indice) => listas[indice % columnas].push(curso))
    return listas
  }, [cursos, columnas])
  const criterios = useMemo(() => notasPorCurso.flatMap(curso => curso.competencias.flatMap(competencia => competencia.criterios.map(criterio => ({ ...criterio, curso: curso.curso, competencia: competencia.label })))), [notasPorCurso])
  const general = promedio(notasPorCurso.map(curso => oficialesPorSlug.get(curso.slug)?.nota ?? promedioCurso(curso)))
  /* Las notas puestas más recientemente, como en el portal del alumno. Las
     fechas ISO en UTC se ordenan bien como texto; una nota sin fecha queda al
     final y el empate respeta el orden de la libreta. */
  const ultimas = criterios.filter(criterio => criterio.nota !== null).sort((a, b) => { const fa = a.calificadoEn ?? ''; const fb = b.calificadoEn ?? ''; return fa === fb ? 0 : fa < fb ? 1 : -1 }).slice(0, 5)
  const pendientes = criterios.filter(criterio => criterio.nota === null)
  /* Debe ejecutarse en todos los renders: colocarlo a la derecha de `||`
     hacía que la primera carga lo omitiera y React detectara un orden de
     hooks distinto cuando llegaban las notas. */
  const releyendo = useRefrescoVisible(refrescando)
  /* Al alternar de estudiante no se reciclan sus calificaciones en pantalla
     mientras llega la siguiente respuesta. */
  const enGris = cargando || releyendo

  return <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
    <Sidebar />
    <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="h-16 w-full shrink-0"><TopNavBar /></div>
      <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
        <div className="w-full px-6 pb-12 pt-8 sm:px-7">
          <h1 className={TITULO_PAGINA}>Notas</h1>
          <p className="mt-3 max-w-[780px] text-base font-normal leading-6 text-on-surface-variant">Cada curso se evalúa por competencias, y cada competencia por criterios. Acá podés ver la nota de cada criterio y el promedio del estudiante en cada competencia y curso.</p>
          {error && <div className="mt-6"><EstadoCarga cargando={false} error={error} recargar={recargar} que="las notas" /></div>}
          <div className="mx-auto mt-6 flex w-full max-w-[1312px] flex-col gap-8 xl:flex-row xl:items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-5">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <label className="flex h-9 w-full max-w-[320px] items-center gap-2 rounded-full border border-outline-variant bg-surface px-3.5 shadow-xs transition-colors focus-within:border-primary"><Search size={14} strokeWidth={1.17} className="shrink-0 text-on-surface-variant" /><input value={busqueda} onChange={evento => setBusqueda(evento.target.value)} placeholder="Buscá un curso, competencia o criterio…" aria-label="Buscar en las notas" className="min-w-0 flex-1 bg-transparent text-[13px] font-normal text-on-surface outline-none placeholder:text-on-surface-variant" /></label>
              </div>
              {periodos.length > 0 && <SelectorBimestre periodos={periodos} valor={periodoId} onCambio={id => setParams({ periodo: id })} />}
              <CarruselCursos cursos={notasPorCurso} activo={busqueda} onElegir={setBusqueda} />
              <div ref={contenedorRef} className="min-w-0">
                {enGris ? <NotasEsqueleto columnas={columnas} /> : cursos.length === 0 ? <p className="rounded-xl border border-dashed border-outline-variant px-6 py-16 text-center text-sm font-medium text-on-surface-variant">No encontramos notas que coincidan con «{busqueda}».</p> : <div className="flex items-start justify-center gap-5">{porColumna.map((lista, indice) => <div key={indice} className="flex w-full min-w-0 max-w-[300px] flex-1 flex-col gap-5">{lista.map(curso => <TarjetaCurso key={curso.id} curso={curso} oficial={oficialesPorSlug.get(curso.slug)} />)}</div>)}</div>}
              </div>
            </div>
            <aside className="flex w-full shrink-0 flex-col gap-5 xl:w-[300px]">
              {enGris ? <PromedioEsqueleto /> : <Promedio valor={general} />}
              <PanelLateral titulo="Últimas calificadas" icono={History}>{enGris ? <FilasPanelEsqueleto filas={5} /> : ultimas.map(item => <FilaPanel key={item.id} to={rutaDeCurso(item.curso)} titulo={item.label} detalle={`${item.curso} · ${item.competencia}`} nota={item.nota} />)}</PanelLateral>
              <PanelLateral titulo="Sin corregir" icono={Clock}>{enGris ? <FilasPanelEsqueleto filas={3} /> : pendientes.length === 0 ? <p className="px-2 py-2.5 text-[13px] font-normal leading-5 text-on-surface-variant">No queda ningún criterio sin nota.</p> : pendientes.slice(0, 6).map(item => <FilaPanel key={item.id} to={rutaDeCurso(item.curso)} titulo={item.label} detalle={`${item.curso} · ${item.competencia}`} nota={null} />)}</PanelLateral>
            </aside>
          </div>
        </div>
      </main>
    </div>
    <MobileNav />
  </div>
}

function TarjetaCurso({ curso, oficial }: { curso: NotasCurso; oficial?: { nota: number; logro: string } }) {
  const { Icono, clase } = estiloArea(curso.area)
  const nota = oficial?.nota ?? promedioCurso(curso)
  return <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface"><div className="group flex items-center gap-2.5 border-b border-outline-variant px-4 py-3"><span title={curso.area} className={`reflejo-icono flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${clase}`}><Icono size={18} strokeWidth={2.25} /></span><span className="min-w-0 flex-1 truncate text-[15px] font-bold leading-5 text-on-surface transition-colors group-hover:text-primary">{curso.curso}</span><Insignia nota={nota} titulo="Promedio del curso" logro={logroPorSigla(oficial?.logro) ?? logroDe(nota)} /></div><div className="flex flex-col p-2">{curso.competencias.map((competencia, indice) => <BloqueCompetencia key={competencia.id} competencia={competencia} numero={indice + 1} />)}</div></div>
}

function BloqueCompetencia({ competencia, numero }: { competencia: Competencia; numero: number }) {
  const [abierta, setAbierta] = useState(false)
  const media = promedioCompetencia(competencia)
  const logro = logroDe(media)
  return <div className="flex flex-col"><button type="button" onClick={() => setAbierta(valor => !valor)} aria-expanded={abierta} className="group flex items-center gap-3 rounded-[10px] px-2 py-2 text-left outline-none transition-colors hover:bg-surface-container focus-visible:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-container text-[11px] font-bold leading-4 text-on-surface-variant transition-colors group-hover:bg-action group-hover:text-on-action">{numero}</span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold leading-[18px] text-on-surface">{competencia.label}</span><span className="block truncate text-[11px] font-normal leading-4 text-on-surface-variant">{competencia.criterios.length} {competencia.tareas ? (competencia.criterios.length === 1 ? 'tarea' : 'tareas') : 'criterios'}{logro ? ` · ${logro.label}` : ''}</span></span><Insignia nota={media} titulo="Promedio de la competencia" /><ChevronDown size={14} strokeWidth={1.75} className={`shrink-0 text-on-surface-variant transition-transform duration-300 ${abierta ? 'rotate-180' : ''}`} /></button><div className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}><div className="overflow-hidden"><div className="ml-4 flex flex-col border-l border-outline-variant pb-1 pl-3 pt-1">{competencia.criterios.map(criterio => <div key={criterio.id} className="flex items-center gap-3 rounded-[10px] px-2 py-1.5"><span className="min-w-0 flex-1 truncate text-[13px] font-normal leading-5 text-on-surface-variant">{criterio.label}</span><Insignia nota={criterio.nota} /></div>)}</div></div></div></div>
}

function Insignia({ nota, titulo, logro: logroForzado }: { nota: number | null; titulo?: string; logro?: Logro | null }) {
  const logro = logroForzado === undefined ? logroDe(nota) : logroForzado
  return <span title={titulo ?? logro?.label} className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold leading-5 tabular-nums ${logro?.clase ?? 'bg-surface-container text-on-surface-variant'}`}>{etiquetaNota(nota)}</span>
}

function FilaPanel({ to, titulo, detalle, nota }: { to: string; titulo: string; detalle: string; nota: number | null }) { return <Link to={to} className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-primary-container"><span className="min-w-0 flex-1 transition-transform duration-200 group-hover:translate-x-1"><span className="block truncate text-[13px] font-semibold leading-[18px] text-on-surface">{titulo}</span><span className="block truncate text-[11px] font-normal leading-4 text-on-surface-variant">{detalle}</span></span><Insignia nota={nota} /></Link> }

function Promedio({ valor }: { valor: number | null }) {
  const logro = logroDe(valor); const aprueba = valor !== null && valor >= NOTA_APROBATORIA
  return <div className="rounded-xl border border-outline-variant bg-surface p-5"><div className="flex items-center gap-2"><TrendingUp size={18} strokeWidth={2} className="shrink-0 text-primary" /><h2 className="flex-1 truncate text-[15px] font-bold leading-5 text-on-surface">Promedio general</h2></div><div className="mt-3 flex items-end gap-2"><p className="flex items-end gap-1"><span className="text-4xl font-extrabold leading-10 tabular-nums text-on-surface">{etiquetaNota(valor)}</span><span className="pb-1 text-base font-semibold text-on-surface-variant">/ {NOTA_MAXIMA}</span></p>{logro && <span className={`mb-1.5 rounded-md px-2 py-0.5 text-xs font-bold leading-5 ${logro.clase}`}>{logro.sigla}</span>}</div><p className="mt-1 text-[13px] font-normal leading-5 text-on-surface-variant">{valor === null ? 'Todavía no tiene notas cargadas.' : aprueba ? `${logro?.label}. La nota mínima para aprobar es ${NOTA_APROBATORIA}.` : `Está por debajo de ${NOTA_APROBATORIA}, la nota mínima para aprobar.`}</p></div>
}

function CarruselCursos({ cursos, activo, onElegir }: { cursos: NotasCurso[]; activo: string; onElegir: (curso: string) => void }) {
  if (!cursos.length) return <div className="h-[42px]" />
  return <div className="marquee w-full" role="group" aria-label="Cursos del estudiante" style={{ ['--marquee-duracion' as string]: `${cursos.length * 5}s` }}><div className="marquee-pista py-1.5">{[0, 1].map(copia => <ul key={copia} aria-hidden={copia === 1} className="flex shrink-0 items-center gap-2.5 pr-2.5">{cursos.map(curso => { const { Icono } = estiloArea(curso.area); const marcado = activo === curso.curso; return <li key={`${copia}-${curso.id}`}><button type="button" tabIndex={copia === 1 ? -1 : undefined} aria-pressed={marcado} onClick={() => onElegir(marcado ? '' : curso.curso)} className={`group/etiqueta flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-2 text-[11px] font-semibold leading-[14px] outline-none transition-[background-color,color,box-shadow] focus-visible:ring-2 focus-visible:ring-primary ${marcado ? 'bg-primary-container text-primary' : 'bg-surface text-on-surface shadow-[0_0_0_1px_var(--color-outline-variant)_inset] hover:bg-primary-container hover:text-primary hover:shadow-none'}`}><Icono size={16} strokeWidth={2} className={`shrink-0 transition-colors ${marcado ? 'text-primary' : 'text-on-surface group-hover/etiqueta:text-primary'}`} />{curso.curso}</button></li> })}</ul>)}</div></div>
}

