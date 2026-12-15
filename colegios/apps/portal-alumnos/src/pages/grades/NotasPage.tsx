import { useState, useMemo, useRef, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, ChevronDown, TrendingUp, Clock, History } from 'lucide-react'
import TopNavBar from '../../components/layout/TopNavBar'
import PanelLateral from '../../components/ui/PanelLateral'
import CarruselCursos from '../../components/notas/CarruselCursos'
import {
  FilasPanelEsqueleto,
  NotasEsqueleto,
  PromedioEsqueleto,
} from '../../components/esqueletos/Notas'
import { estiloArea } from '../../data/areas'
import {
  EstadoCarga,
  SelectorBimestre,
  useRefrescoVisible,
  useSalaUsuario,
} from '@kooaly/api'
import { useNotas, useNotasDetalle, useRutaDeCurso, type NotaCurso } from '../../datos'
import { TITULO_PAGINA } from '@kooaly/api'
import {
  promedio,
  promedioCompetencia,
  promedioCurso,
  ultimasNotas,
  sinCorregir,
  etiquetaNota,
  logroDe,
  logroPorSigla,
  NOTA_MAXIMA,
  NOTA_APROBATORIA,
  type Competencia,
  type NotasCurso,
  type Logro,
} from '../../data/notas'

export default function NotasPage() {
  const [params, setParams] = useSearchParams()
  /* Sin selección manual se mira el periodo vigente, que resuelven los
     hooks solos; con ?periodo=<id> en la URL, ese gana en los dos. */
  const periodoOverride = params.get('periodo') ?? undefined

  const {
    cursos: notasPorCurso,
    periodos,
    periodoActivo,
    cargando,
    refrescando,
    error,
    recargar: recargarDetalle,
  } = useNotasDetalle(periodoOverride)
  const rutaDeCurso = useRutaDeCurso()

  /* El consolidado oficial por curso: se cruza con el detalle por `slug`,
     que las dos consultas derivan igual del nombre del curso. */
  const { notas: notasOficiales, recargar: recargarNotas } = useNotas(periodoOverride)
  const notasOficialesPorSlug = useMemo(
    () => new Map(notasOficiales.map(n => [n.slug, n])),
    [notasOficiales]
  )

  /* Calificar algo del periodo que se está mirando refresca la pantalla
     sola. Sin periodo elegido a mano se recarga ante cualquier aviso —es
     el que se ve por defecto—; elegido uno, solo cuenta lo que llega para
     ese mismo periodo. */
  useSalaUsuario(cambio => {
    if (!periodoOverride || cambio.periodoId === periodoActivo) {
      recargarNotas()
      recargarDetalle()
    }
  })

  const [busqueda, setBusqueda] = useState('')

  const cursos = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return notasPorCurso

    return notasPorCurso
      .map(c => ({
        ...c,
        // Si el curso coincide se muestra entero; si no, solo las
        // competencias o los criterios que coincidan.
        competencias: c.curso.toLowerCase().includes(q)
          ? c.competencias
          : c.competencias.filter(
              k =>
                k.label.toLowerCase().includes(q) ||
                k.criterios.some(cr => cr.label.toLowerCase().includes(q))
            ),
      }))
      .filter(c => c.competencias.length > 0)
  }, [busqueda, notasPorCurso])

  /* Las tarjetas se reparten en columnas de verdad, no con `grid` ni con
     `columns`: en la grilla la fila crece y empuja a todas las columnas, y
     en las columnas CSS el navegador rebalancea y las hace saltar. Con una
     columna por cada lista, desplegar una tarjeta solo mueve a las que
     tiene debajo en su misma columna. */
  const contenedorRef = useRef<HTMLDivElement>(null)
  const [columnas, setColumnas] = useState(1)

  useEffect(() => {
    const el = contenedorRef.current
    if (!el) return

    /* Ancho mínimo de una columna, no el ideal: es lo que decide cuántas
       entran. Con 240 las tres caben desde 760px de columna, que es lo que
       queda en un portátil con el rail abierto. El ancho real lo pone el
       `max-w` de cada columna, así no se estiran cuando sobra sitio. */
    const ANCHO_MINIMO = 240
    const HUECO = 20
    /* Tres es el techo: con más, el nombre de la competencia deja de entrar. */
    const MAXIMO = 3

    const calcular = () => {
      const ancho = el.clientWidth
      const caben = Math.floor((ancho + HUECO) / (ANCHO_MINIMO + HUECO))
      setColumnas(Math.min(MAXIMO, Math.max(1, caben)))
    }

    calcular()
    // Observa el contenedor y no la ventana: el ancho también cambia al
    // plegar el rail lateral, sin que la ventana se mueva.
    const observador = new ResizeObserver(calcular)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  /** Reparto en orden, uno por columna: así una tarjeta nunca cambia de sitio. */
  const porColumna = useMemo(() => {
    const listas: NotasCurso[][] = Array.from({ length: columnas }, () => [])
    cursos.forEach((curso, i) => listas[i % columnas].push(curso))
    return listas
  }, [cursos, columnas])

  /* Promedio simple de las notas oficiales por curso —la misma fuente que
     alimenta el acta—, con el cálculo local como respaldo curso por curso
     mientras el consolidado de alguno todavía no corrió. */
  const general = promedio(
    notasPorCurso.map(c => notasOficialesPorSlug.get(c.slug)?.nota ?? promedioCurso(c))
  )
  const ultimas = ultimasNotas(notasPorCurso, 5)
  const pendientes = sinCorregir(notasPorCurso)

  /* Primera carga: no hay nada que conservar en pantalla, así que la página
     se pinta entera en gris. */
  const primeraCarga = cargando && notasPorCurso.length === 0

  /* Y cuando el docente guarda una nota desde su portal, el aviso en vivo
     hace releer *esto* —no la página—, así que el gris se queda dentro de las
     tarjetas y los paneles: el encabezado, el buscador y el selector de
     bimestre no se mueven de su sitio. Si la respuesta llega enseguida, que
     es lo normal, ni siquiera se llega a ver: el número cambia y ya.
     `useRefrescoVisible` es quien decide eso. */
  const releyendo = useRefrescoVisible(refrescando)
  const enGris = primeraCarga || releyendo

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="w-full px-6 pb-12 pt-8 sm:px-7">
            {/* ── Encabezado ───────────────────────────────────────── */}
            <h1 className={TITULO_PAGINA}>Tus Notas</h1>
            <p className="mt-3 max-w-[780px] text-base font-normal leading-6 text-on-surface-variant">
              Cada curso se evalúa por competencias, y cada competencia por criterios. Acá vas a ver
              la nota de cada criterio y el promedio que llevás en cada competencia y en el curso.
            </p>

            {/* Solo para el fallo: la espera ya la cuenta el gris de las
                tarjetas, y una franja que aparece y desaparece encima del
                título empujaba la página entera hacia abajo y de vuelta. */}
            {error && (
              <div className="mt-6">
                <EstadoCarga
                  cargando={false}
                  error={error}
                  recargar={recargarDetalle}
                  que="tus notas"
                />
              </div>
            )}

            {/* ── Cursos + panel ─────────────────────────────────────
                El encabezado queda a la izquierda; lo que se centra en
                pantallas anchas es este bloque: tarjetas y panel juntos. */}
            <div className="mx-auto mt-6 flex w-full max-w-[1312px] flex-col gap-8 xl:flex-row xl:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-5">
                {/* ── Buscador ─────────────────────────────────────── */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <label className="flex h-9 w-full max-w-[320px] items-center gap-2 rounded-full border border-outline-variant bg-surface px-3.5 shadow-xs transition-colors focus-within:border-primary">
                    <Search
                      size={14}
                      strokeWidth={1.17}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <input
                      value={busqueda}
                      onChange={e => setBusqueda(e.target.value)}
                      placeholder="Buscá un curso, competencia o criterio…"
                      aria-label="Buscar en tus notas"
                      className="min-w-0 flex-1 bg-transparent text-[13px] font-normal text-on-surface outline-none placeholder:text-on-surface-variant"
                    />
                  </label>

                </div>

                {/* ── Bimestre: en su propia fila, a la izquierda ───── */}
                {periodos.length > 0 && (
                  <SelectorBimestre
                    periodos={periodos}
                    valor={periodoActivo}
                    onCambio={id => setParams({ periodo: id })}
                  />
                )}

                {/* ── Cinta de cursos ──────────────────────────────── */}
                <CarruselCursos activo={busqueda} onElegir={setBusqueda} />

                <div ref={contenedorRef} className="min-w-0">
                  {enGris ? (
                    /* Las columnas ya están contadas por el `ResizeObserver`,
                       así que el esqueleto se reparte igual que las tarjetas
                       y ninguna cambia de columna al llegar. */
                    <NotasEsqueleto columnas={columnas} />
                  ) : cursos.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-outline-variant px-6 py-16 text-center text-sm font-medium text-on-surface-variant">
                      No encontramos notas que coincidan con «{busqueda}».
                    </p>
                  ) : (
                    /* Las columnas se topan en 300px y el grupo se centra: así las
                       tarjetas no se estiran cuando sobra ancho. */
                    <div className="flex items-start justify-center gap-5">
                      {porColumna.map((lista, i) => (
                        <div
                          key={i}
                          className="flex w-full min-w-0 max-w-[300px] flex-1 flex-col gap-5"
                        >
                          {lista.map(curso => (
                            <TarjetaCurso
                              key={curso.slug}
                              curso={curso}
                              oficial={notasOficialesPorSlug.get(curso.slug)}
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <aside className="flex w-full shrink-0 flex-col gap-5 xl:w-[300px]">
                {enGris ? <PromedioEsqueleto /> : <Promedio valor={general} />}

                <PanelLateral titulo="Últimas calificadas" icono={History}>
                  {enGris ? (
                    <FilasPanelEsqueleto filas={5} />
                  ) : (
                    ultimas.map(item => (
                      <FilaPanel
                        key={item.id}
                        to={rutaDeCurso(item.curso)}
                        titulo={item.label}
                        detalle={`${item.curso} · ${item.competencia}`}
                        nota={item.nota}
                      />
                    ))
                  )}
                </PanelLateral>

                <PanelLateral titulo="Sin corregir" icono={Clock}>
                  {enGris ? (
                    <FilasPanelEsqueleto filas={3} />
                  ) : pendientes.length === 0 ? (
                    <p className="px-2 py-2.5 text-[13px] font-normal leading-5 text-on-surface-variant">
                      No te queda ningún criterio sin nota.
                    </p>
                  ) : (
                    pendientes
                      .slice(0, 6)
                      .map(item => (
                        <FilaPanel
                          key={item.id}
                          to={rutaDeCurso(item.curso)}
                          titulo={item.label}
                          detalle={`${item.curso} · ${item.competencia}`}
                          nota={null}
                        />
                      ))
                  )}
                </PanelLateral>
              </aside>
            </div>
          </div>
        </main>
      </div>

    </div>
  )
}

/* ── Curso ───────────────────────────────────────────────────────── */

function TarjetaCurso({ curso, oficial }: { curso: NotasCurso; oficial?: NotaCurso }) {
  const { Icono, clase } = estiloArea(curso.area)
  /* El promedio oficial del curso —el que calcula el backend en
     `notas_periodo`— manda; el cálculo local solo respalda mientras ese
     consolidado todavía no corrió para este curso. */
  const promedioDelCurso = oficial?.nota ?? promedioCurso(curso)
  const logroDelCurso = logroPorSigla(oficial?.logro) ?? logroDe(promedioDelCurso)

  return (
    <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface">
      {/* Cabecera: solo el nombre del curso. El área ya no se escribe, la
          dice el glifo, teñido con el color que le toca sobre su pastel. */}
      <div className="group flex items-center gap-2.5 border-b border-outline-variant px-4 py-3">
        {/* El glifo va sobre un cuadro de su mismo color, más suave; al
            pasar el mouse por la cabecera lo cruza un destello. */}
        <span
          title={curso.area}
          className={`reflejo-icono flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${clase}`}
        >
          <Icono size={18} strokeWidth={2.25} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold leading-5 text-on-surface transition-colors group-hover:text-primary">
          {curso.curso}
        </span>

        {/* El promedio del curso, con la misma píldora que las competencias.
            Entra en el alto que ya tenía la cabecera: no la agranda. */}
        <Insignia nota={promedioDelCurso} titulo="Promedio del curso" logro={logroDelCurso} />
      </div>

      {/* Competencias */}
      <div className="flex flex-col p-2">
        {curso.competencias.map((competencia, i) => (
          <BloqueCompetencia key={competencia.id} competencia={competencia} numero={i + 1} />
        ))}
      </div>
    </div>
  )
}

/**
 * Una competencia es la sección general: muestra su promedio y, al abrirla,
 * los criterios con los que se calculó.
 */
function BloqueCompetencia({ competencia, numero }: { competencia: Competencia; numero: number }) {
  const [abierta, setAbierta] = useState(false)
  const media = promedioCompetencia(competencia)
  const logro = logroDe(media)

  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setAbierta(v => !v)}
        aria-expanded={abierta}
        className="group flex items-center gap-3 rounded-[10px] px-2 py-2 text-left outline-none transition-colors hover:bg-surface-container focus-visible:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        {/* El número es lo que se enciende: pasa a azul lleno con el dígito en
            blanco, y arrastra a la fila, que toma su fondo de hover. */}
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-container text-[11px] font-bold leading-4 text-on-surface-variant transition-colors group-hover:bg-action group-hover:text-on-action group-focus-visible:bg-action group-focus-visible:text-on-action">
          {numero}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold leading-[18px] text-on-surface">
            {competencia.label}
          </span>
          <span className="block truncate text-[11px] font-normal leading-4 text-on-surface-variant">
            {competencia.criterios.length}{' '}
            {competencia.tareas
              ? competencia.criterios.length === 1 ? 'tarea' : 'tareas'
              : 'criterios'}
            {logro ? ` · ${logro.label}` : ''}
          </span>
        </span>

        <Insignia nota={media} titulo="Promedio de la competencia" />
        <ChevronDown
          size={14}
          strokeWidth={1.75}
          className={`shrink-0 text-on-surface-variant transition-transform duration-300 ${
            abierta ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          {/* Los criterios cuelgan de la competencia: el filete de la
              izquierda es lo que marca esa dependencia. */}
          <div className="ml-4 flex flex-col border-l border-outline-variant pb-1 pl-3 pt-1">
            {competencia.criterios.map(criterio => (
              <div key={criterio.id} className="flex items-center gap-3 rounded-[10px] px-2 py-1.5">
                <span className="min-w-0 flex-1 truncate text-[13px] font-normal leading-5 text-on-surface-variant">
                  {criterio.label}
                </span>
                <Insignia nota={criterio.nota} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Piezas ──────────────────────────────────────────────────────── */

/**
 * Nota en píldora, teñida con la escala de logro del currículo.
 *
 * `logro` es opcional: cuando ya se sabe cuál es —por ejemplo, el oficial
 * que manda el backend— se usa ese en vez de recalcularlo a partir de la
 * nota, que es lo que hace por defecto el resto de las píldoras (criterios y
 * competencias, que no tienen versión oficial propia).
 */
function Insignia({
  nota,
  titulo,
  logro: logroForzado,
}: {
  nota: number | null
  titulo?: string
  logro?: Logro | null
}) {
  const logro = logroForzado !== undefined ? logroForzado : logroDe(nota)

  return (
    <span
      title={titulo ?? logro?.label}
      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold leading-5 tabular-nums ${
        logro?.clase ?? 'bg-surface-container text-on-surface-variant'
      }`}
    >
      {etiquetaNota(nota)}
    </span>
  )
}

/**
 * Fila de los paneles laterales. Al pasar el mouse toda la fila —nota
 * incluida— se pinta de un pastel y el texto se corre un poco a la derecha.
 */
function FilaPanel({
  to,
  titulo,
  detalle,
  nota,
}: {
  to: string
  titulo: string
  detalle: string
  nota: number | null
}) {
  return (
    <Link
      to={to}
      className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-primary-container"
    >
      <span className="min-w-0 flex-1 transition-transform duration-200 group-hover:translate-x-1">
        <span className="block truncate text-[13px] font-semibold leading-[18px] text-on-surface transition-colors group-hover:text-primary">
          {titulo}
        </span>
        <span className="block truncate text-[11px] font-normal leading-4 text-on-surface-variant">
          {detalle}
        </span>
      </span>
      <Insignia nota={nota} />
    </Link>
  )
}

function Promedio({ valor }: { valor: number | null }) {
  const aprueba = valor !== null && valor >= NOTA_APROBATORIA
  const logro = logroDe(valor)

  return (
    <div className="rounded-xl border border-outline-variant bg-surface p-5">
      <div className="flex items-center gap-2">
        <TrendingUp size={18} strokeWidth={2} className="shrink-0 text-primary" />
        <h2 className="flex-1 truncate text-[15px] font-bold leading-5 text-on-surface">
          Promedio general
        </h2>
      </div>

      <div className="mt-3 flex items-end gap-2">
        <p className="flex items-end gap-1">
          <span className="text-4xl font-extrabold leading-10 tabular-nums text-on-surface">
            {etiquetaNota(valor)}
          </span>
          <span className="pb-1 text-base font-semibold text-on-surface-variant">
            / {NOTA_MAXIMA}
          </span>
        </p>
        {logro && (
          <span
            className={`mb-1.5 rounded-md px-2 py-0.5 text-xs font-bold leading-5 ${logro.clase}`}
          >
            {logro.sigla}
          </span>
        )}
      </div>

      <p className="mt-1 text-[13px] font-normal leading-5 text-on-surface-variant">
        {valor === null
          ? 'Todavía no tenés notas cargadas.'
          : aprueba
            ? `${logro?.label}. La nota mínima para aprobar es ${NOTA_APROBATORIA}.`
            : `Estás por debajo de ${NOTA_APROBATORIA}, la nota mínima para aprobar.`}
      </p>
    </div>
  )
}
