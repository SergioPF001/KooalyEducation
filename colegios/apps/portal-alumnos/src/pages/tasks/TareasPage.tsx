import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Lock } from 'lucide-react'
import { Esqueleto, EstadoCarga, useAhora, useRefrescoVisible } from '@kooaly/api'
import TopNavBar from '../../components/layout/TopNavBar'
import { partirVencimiento, porPrioridad, type Actividad, type ActividadEstado } from '../../data/actividades'
import { useActividades, useFicha } from '../../datos'
import './tareas-page.css'

type EtapaId = 'pendientes' | 'programadas' | 'entregadas' | 'vencidas'
type Vista = 'linea' | 'tabla'

const ETAPAS: {
  id: EtapaId
  nombre: string
  descripcion: string
  vacio: string
  estados: ActividadEstado[]
}[] = [
  {
    id: 'pendientes',
    nombre: 'Pendientes',
    descripcion: 'Para trabajar y entregar.',
    vacio: 'No tenés tareas pendientes.',
    estados: ['Por vencer', 'Pendiente'],
  },
  {
    id: 'programadas',
    nombre: 'Programadas',
    descripcion: 'Todavía no están abiertas.',
    vacio: 'No hay tareas programadas.',
    estados: ['Programado'],
  },
  {
    id: 'entregadas',
    nombre: 'Entregadas',
    descripcion: 'Ya enviaste tu trabajo.',
    vacio: 'Todavía no hay tareas entregadas.',
    estados: ['Entregado', 'Calificado'],
  },
  {
    id: 'vencidas',
    nombre: 'Vencidas',
    descripcion: 'El plazo de entrega terminó.',
    vacio: 'No tenés tareas vencidas.',
    estados: ['Sin entregar'],
  },
]

type Grupo = (typeof ETAPAS)[number] & { tareas: Actividad[] }

const formatoDia = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })

function fechaValida(iso: string) {
  const fecha = new Date(iso)
  if (!iso || Number.isNaN(fecha.getTime())) return null
  return fecha
}

function ordenDeEtapa(actividades: Actividad[], etapa: EtapaId) {
  const ordenadas = porPrioridad(actividades)
  return etapa === 'entregadas' || etapa === 'vencidas'
    ? ordenadas.reverse()
    : ordenadas
}

function accionDe(actividad: Actividad, etapa: EtapaId) {
  if (etapa === 'entregadas') return 'Ver entrega'
  if (etapa === 'vencidas') return 'Ver tarea'
  if (etapa === 'programadas') return 'Ver detalles'
  return actividad.tipo === 'Evaluación' ? 'Ir a la evaluación' : 'Ir a la tarea'
}

/** «Disponible en 2 días», «en 5 horas»…: cuánto falta para que abra. */
function textoDisponible(abre: string | undefined, ahora: Date) {
  const fecha = abre ? fechaValida(abre) : null
  if (!fecha) return 'Disponible pronto'
  const horas = (fecha.getTime() - ahora.getTime()) / 3_600_000
  if (horas < 1) {
    const minutos = Math.max(1, Math.ceil(horas * 60))
    return `Disponible en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`
  }
  if (horas < 24) {
    const enteras = Math.floor(horas)
    return `Disponible en ${enteras} ${enteras === 1 ? 'hora' : 'horas'}`
  }
  const dias = Math.max(1, Math.round(horas / 24))
  return `Disponible en ${dias} ${dias === 1 ? 'día' : 'días'}`
}

/**
 * El rótulo fino que va sobre las tarjetas de la línea. Pendientes lleva uno
 * solo, arriba de todo, con cuántas quedan; en Programadas cada tarjeta dice
 * cuándo abre, y las que abren en el mismo plazo comparten el rótulo.
 */
function rotularTareas(etapa: EtapaId, tareas: Actividad[], ahora: Date) {
  let anterior: string | null = null
  return tareas.map((actividad, indice) => {
    let rotulo: string | null = null
    if (etapa === 'pendientes' && indice === 0) {
      rotulo = `Tienes ${tareas.length} ${tareas.length === 1 ? 'entrega pendiente' : 'entregas pendientes'}`
    } else if (etapa === 'programadas') {
      const texto = textoDisponible(actividad.abre, ahora)
      rotulo = texto === anterior ? null : texto
      anterior = texto
    }
    return { actividad, rotulo }
  })
}

export default function TareasPage() {
  const { actividades, cargando, refrescando, error, recargar } = useActividades()
  const { datos: ficha, cargando: cargandoFicha, error: errorFicha } = useFicha()
  const gradoAlumno = ficha?.grado?.trim()
  const nivelAlumno = ficha?.nivel?.trim() || gradoAlumno?.match(/\b(inicial|primaria|secundaria)\b/i)?.[0]
  const gradoNumero = gradoAlumno?.match(/^\d+/)?.[0]
  const gradoCorto = gradoNumero ? `${gradoNumero}°` : gradoAlumno?.replace(/\s+de\s+.+$/i, '')
  const seccionAlumno = ficha?.seccion?.trim()
  const [vista, setVista] = useState<Vista>(() =>
    new URLSearchParams(window.location.search).get('modo') === 'tabla'
      || new URLSearchParams(window.location.search).get('vista') === 'tareas-tabla'
      ? 'tabla' : 'linea')
  const [cursoElegido, setCursoElegido] = useState('todos')
  /* «Línea» va centrada y «Tabla» a todo el ancho, así que el selector cambia de
     lugar al pasar de una a otra. Se anota dónde estaba y, ya pintada la vista
     nueva, se lo lleva deslizando hasta su sitio (FLIP) mientras su pastilla
     cruza a la otra opción: sin esto saltaría de golpe. */
  const dock = useRef<HTMLDivElement>(null)
  const dockAntes = useRef<DOMRect | null>(null)
  function cambiarVista(nueva: Vista) {
    if (nueva === vista) return
    dockAntes.current = dock.current?.getBoundingClientRect() ?? null
    setVista(nueva)
  }
  useLayoutEffect(() => {
    const antes = dockAntes.current
    dockAntes.current = null
    const elemento = dock.current
    if (!antes || !elemento || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const despues = elemento.getBoundingClientRect()
    const dx = antes.left - despues.left
    const dy = antes.top - despues.top
    if (!dx && !dy) return
    elemento.animate?.(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    )
  }, [vista])
  const releyendo = useRefrescoVisible(refrescando)
  const ahora = useAhora()
  const enGris = (cargando && actividades.length === 0) || releyendo

  const nombresCursos = useMemo(() =>
    [...new Set(actividades.map(actividad => actividad.curso).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es')),
  [actividades])
  const cursoActivo = nombresCursos.includes(cursoElegido) ? cursoElegido : 'todos'
  const visibles = useMemo(() =>
    cursoActivo === 'todos'
      ? actividades
      : actividades.filter(actividad => actividad.curso === cursoActivo),
  [actividades, cursoActivo])
  const grupos = useMemo(() =>
    ETAPAS.map(etapa => ({
      ...etapa,
      tareas: ordenDeEtapa(
        visibles.filter(actividad => etapa.estados.includes(actividad.estado)),
        etapa.id,
      ),
    })),
  [visibles])
  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {/* En «Tabla» la página va a todo el ancho y el encabezado toma la
              forma del horario: un solo título pegado a la izquierda, una
              línea gris debajo y la leyenda de colores. «Línea» no cambia.
              El encabezado y el selector son los mismos elementos en las dos
              vistas, así el selector no se vuelve a montar y su pastilla se
              desliza de una opción a la otra. */}
          <div className={`tareas-page${vista === 'tabla' ? ' tareas-page--tabla' : ''}`}>
            <header className="tareas-encabezado">
              <div>
                {vista === 'linea' && <span className="tareas-sobretitulo">Tu espacio académico</span>}
                <h1>Mis tareas</h1>
                <p>Seguí tus entregas desde que se publican hasta que termina su plazo.</p>
                {vista === 'tabla' && (
                  <div className="tareas-tabla-leyenda" aria-label="Estados de las tareas">
                    {ETAPAS.map(etapa => <span key={etapa.id} className={`tareas-columna--${etapa.id}`}><i aria-hidden />{etapa.nombre}</span>)}
                  </div>
                )}
              </div>
              <div ref={dock} className="tareas-dock" role="group" aria-label="Vista de tareas" data-vista={vista}>
                <span className="tareas-dock-indicador" aria-hidden />
                <button type="button" aria-pressed={vista === 'linea'} className={vista === 'linea' ? 'is-active' : ''} onClick={() => cambiarVista('linea')}>Línea</button>
                <button type="button" aria-pressed={vista === 'tabla'} className={vista === 'tabla' ? 'is-active' : ''} onClick={() => cambiarVista('tabla')}>Tabla</button>
              </div>
            </header>

            {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus tareas" />}

            {nombresCursos.length > 1 && (
              <nav className="tareas-filtros" aria-label="Filtrar tareas por curso">
                <span>Mis cursos</span>
                <div>
                  <button type="button" aria-pressed={cursoActivo === 'todos'} className={cursoActivo === 'todos' ? 'is-active' : ''} onClick={() => setCursoElegido('todos')}>Todos</button>
                  {nombresCursos.map(nombre => (
                    <button key={nombre} type="button" aria-pressed={cursoActivo === nombre} className={cursoActivo === nombre ? 'is-active' : ''} onClick={() => setCursoElegido(nombre)}>{nombre}</button>
                  ))}
                </div>
              </nav>
            )}

            {vista === 'linea'
              ? <div className="tareas-linea" aria-busy={enGris}>
                  {grupos.map(etapa => (
                    <section className={`tareas-etapa tareas-etapa--${etapa.id}`} aria-labelledby={`tareas-${etapa.id}`} key={etapa.id}>
                      <div className="tareas-etapa-intro">
                        <span className="tareas-etapa-chip">{etapa.nombre}</span>
                        <h2 id={`tareas-${etapa.id}`}>{etapa.nombre}</h2>
                        <p>{etapa.descripcion}</p>
                      </div>
                      <div className="tareas-etapa-trayecto">
                        {enGris
                          ? <><Esqueleto className="tareas-esqueleto" /><Esqueleto className="tareas-esqueleto" /></>
                          : etapa.tareas.length
                            ? rotularTareas(etapa.id, etapa.tareas, ahora).map(({ actividad, rotulo }) => (
                              <Fragment key={actividad.id}>
                                {rotulo && <p className="tareas-rotulo">{rotulo}</p>}
                                <div className="tareas-hito">
                                  {/* Lo vencido ya no se puede entregar: su punto es un candado. */}
                                  {etapa.id === 'vencidas' && (
                                    <span className="tareas-hito-candado" aria-hidden><Lock size={11} strokeWidth={2} /></span>
                                  )}
                                  <TarjetaTarea actividad={actividad} etapa={etapa.id} />
                                </div>
                              </Fragment>
                            ))
                            : <p className="tareas-etapa-vacia">{etapa.vacio}</p>}
                      </div>
                    </section>
                  ))}
                </div>
              : <TablaTareas grupos={grupos} cargando={enGris} />}

            {vista === 'linea' && !enGris && !(cargandoFicha && !ficha) && (
              <section className="tareas-cursos-final" aria-label="Grado del alumno">
                <svg className="tareas-cursos-union" viewBox="0 0 128 74" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="tareas-union-degradado" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e4e0d9" />
                      <stop offset="38%" stopColor="#e4e0d9" />
                      <stop offset="74%" stopColor="#95b8ff" />
                      <stop offset="100%" stopColor="#2d6ef0" />
                    </linearGradient>
                  </defs>
                  <path className="tareas-cursos-union-ancha" d="M62.5 0h3v18c0 38 13 56 62.5 56H0c49.5 0 62.5-18 62.5-56V0Z" fill="url(#tareas-union-degradado)" />
                  <path className="tareas-cursos-union-estrecha" d="M8 0h4v18c0 38 28 56 116 56H0c6-18 8-39 8-56V0Z" fill="url(#tareas-union-degradado)" />
                </svg>
                <div className="tareas-curso-banner">
                  <span>Tu nivel</span>
                  <strong>{nivelAlumno ? nivelAlumno.replace(/^./, letra => letra.toUpperCase()) : errorFicha ? 'Nivel no disponible' : 'Nivel por asignar'}</strong>
                  <small>{gradoCorto ? `${gradoCorto}${seccionAlumno ? ` sección ${seccionAlumno}` : ''}` : 'Grado por asignar'}</small>
                </div>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

function TarjetaTarea({ actividad, etapa }: {
  actividad: Actividad
  etapa: EtapaId
}) {
  const { dia, mes, hora } = partirVencimiento(actividad.vence)
  return <article className={`tareas-tarjeta tareas-tarjeta--${etapa}`}>
    <time className="tareas-tarjeta-fecha" dateTime={fechaValida(actividad.vence) ? actividad.vence : undefined} aria-label={mes ? `${dia} ${mes}` : 'Sin fecha de cierre'}>
      <strong>{dia}</strong>
      <span>{mes}</span>
    </time>
    <div className="tareas-tarjeta-contenido">
      <div className="tareas-tarjeta-meta">
        <span className="tareas-tarjeta-curso">{actividad.curso}</span>
        <i aria-hidden>·</i>
        <span>{hora}</span>
      </div>
      <h3>{actividad.titulo}</h3>
    </div>
    <Link to={actividad.ruta} className="tareas-tarjeta-accion" aria-label={`${accionDe(actividad, etapa)}: ${actividad.titulo}`}>
      {accionDe(actividad, etapa)} <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden />
    </Link>
  </article>
}

/* ── Tabla ─────────────────────────────────────────────────────────
   Las tareas repartidas en sus cuatro estados, con el lenguaje del
   horario: cabeceras grises, tarjetas en pasteles poco intensos y un
   punto de color por estado. Sin semanas: lo que importa es en qué
   punto está cada una, y dentro de cada columna van por urgencia. */

function TablaTareas({ grupos, cargando }: { grupos: Grupo[]; cargando: boolean }) {
  return <section className="tareas-tabla" aria-label="Tareas por estado" aria-busy={cargando}>
    <div className="tareas-tablero">
      {grupos.map(grupo => (
        <section key={grupo.id} className={`tareas-columna tareas-columna--${grupo.id}`} aria-labelledby={`tablero-${grupo.id}`}>
          <h3 id={`tablero-${grupo.id}`}>
            <span><i aria-hidden />{grupo.nombre}</span>
            {!cargando && <small>{grupo.tareas.length}</small>}
          </h3>
          <div className="tareas-columna-lista">
            {cargando
              ? <><Esqueleto className="tareas-tablero-esqueleto" /><Esqueleto className="tareas-tablero-esqueleto" /></>
              : grupo.tareas.length
                ? grupo.tareas.map(actividad => <FichaTarea key={actividad.id} actividad={actividad} etapa={grupo.id} />)
                : <p className="tareas-columna-vacia">{grupo.vacio}</p>}
          </div>
        </section>
      ))}
    </div>
  </section>
}

/** La fecha que importa en cada estado: cuándo abre, cuándo cierra o cuándo cerró. */
function textoFecha(actividad: Actividad, etapa: EtapaId) {
  if (etapa === 'programadas' && actividad.abre) {
    const abre = fechaValida(actividad.abre)
    if (abre) return `Abre el ${formatoDia.format(abre)}`
  }
  const vence = fechaValida(actividad.vence)
  if (!vence) return 'Sin fecha de cierre'
  const dia = formatoDia.format(vence)
  if (etapa === 'vencidas') return `Cerró el ${dia}`
  if (etapa === 'entregadas') return `Cierre: ${dia}`
  return `Cierra el ${dia} · ${partirVencimiento(actividad.vence).hora}`
}

/** El tipo siempre; delante, lo que pide atención: que vence pronto o su nota. */
function etiquetasDe(actividad: Actividad) {
  const etiquetas: { texto: string; destacada?: boolean }[] = []
  if (actividad.estado === 'Por vencer') etiquetas.push({ texto: 'Por vencer', destacada: true })
  if (actividad.estado === 'Calificado') {
    etiquetas.push({ texto: actividad.nota != null ? `Nota ${actividad.nota}` : 'Calificada', destacada: true })
  }
  etiquetas.push({ texto: actividad.tipo })
  return etiquetas
}

/** Una tarea como una clase del horario: título, cuándo, de qué curso y sus etiquetas. */
function FichaTarea({ actividad, etapa }: { actividad: Actividad; etapa: EtapaId }) {
  return <Link to={actividad.ruta} className="tareas-ficha">
    <strong title={actividad.titulo}>{actividad.titulo}</strong>
    <span className="tareas-ficha-hora"><Clock3 size={13} aria-hidden />{textoFecha(actividad, etapa)}</span>
    <span className="tareas-ficha-curso">{actividad.curso}</span>
    <span className="tareas-ficha-etiquetas">
      {etiquetasDe(actividad).map(etiqueta => (
        <span key={etiqueta.texto} className={etiqueta.destacada ? 'is-destacada' : undefined}>{etiqueta.texto}</span>
      ))}
    </span>
  </Link>
}
