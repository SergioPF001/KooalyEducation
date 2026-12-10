import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  Download,
  FileText,
  Search,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import AvatarPersona from '../../components/mensajeria/AvatarPersona'
import { EstadoCarga, TextoConEnlaces, VistaPreviaArchivo, esPrevisualizable, formatoPeso, guardarArchivo } from '@kooaly/api'
import {
  NOTA_MAXIMA,
  useEntregaDe,
  useRevision,
  type AlumnoRevision,
  type EstadoRevision,
} from '../../datos/revision'

/* ── Estados de corrección ───────────────────────────────────────────── */

const FILTROS = ['Todos', 'Por calificar', 'Calificados', 'Sin entrega'] as const
type Filtro = (typeof FILTROS)[number]

/** Un tono por estado, el mismo que usa el panel de actividades del inicio. */
const TONO: Record<EstadoRevision, string> = {
  'Por calificar': 'bg-primary-container text-primary',
  Calificado: 'bg-success-container text-on-success-container',
  'Sin entrega': 'bg-error-container text-on-error-container',
}

/** Sangría lateral, la misma que usa la página del curso. */
const SANGRIA = 'px-6'

function criteriosDeActividad(consigna: unknown[]): string[] {
  for (const parte of consigna) {
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) continue
    const configuracion = (parte as Record<string, unknown>).configuracion
    if (!configuracion || typeof configuracion !== 'object' || Array.isArray(configuracion)) continue
    const valores = (configuracion as Record<string, unknown>).entregables
    if (Array.isArray(valores)) {
      return valores.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    }
  }
  return []
}

/**
 * Corrección de una tarea, alumno por alumno.
 *
 * La clase, lo entregado y la nota son del servidor: la lista recorre la
 * nómina del aula —así aparece también quien no entregó—, los archivos son los
 * que subió cada alumno y «Guardar calificación» escribe la nota, que es de
 * donde sale después la libreta.
 */
export default function TareaRevisionPage() {
  const { cursoId, tareaId } = useParams()
  const navegar = useNavigate()

  const {
    actividad,
    consigna,
    alumnos,
    miembrosGrupo,
    grupal,
    alumno,
    indice,
    calificados,
    elegir,
    irA,
    calificar,
    calificarGrupo,
    cargando,
    error,
    recargar,
  } = useRevision(cursoId, tareaId)

  const entrega = useEntregaDe(alumno?.entregaId ?? null)

  const [archivosPorAlumno, setArchivosPorAlumno] = useState<Record<string, string>>({})
  /** Nota y comentario por alumno: cambiar de alumno no pierde lo escrito. */
  const [notas, setNotas] = useState<Record<string, string>>({})
  const [comentarios, setComentarios] = useState<Record<string, string>>({})
  const [criteriosPorAlumno, setCriteriosPorAlumno] = useState<Record<string, string[]>>({})
  /** La nota arranca como un botón y se convierte en campo al pulsarlo. */
  const [alumnoEditandoNotaId, setAlumnoEditandoNotaId] = useState<string | null>(null)

  /* Lo ya corregido se precarga en el campo, para que recalificar parta de la
     nota que hay y no de un casillero en blanco. */
  const notaEscrita =
    notas[alumno?.alumnoId ?? ''] ??
    (alumno?.nota !== null && alumno?.nota !== undefined ? String(alumno.nota) : '')
  const comentario = comentarios[alumno?.alumnoId ?? ''] ?? entrega.entrega?.retroalimentacion ?? ''

  const alumnoId = alumno?.alumnoId ?? ''
  const archivoId = archivosPorAlumno[alumnoId]
  const intentos = useMemo(
    () => entrega.entrega?.intentos ?? [],
    [entrega.entrega?.intentos],
  )
  const archivosDeIntentos = useMemo(
    () => intentos.flatMap(intento => intento.archivos.map(a => ({
      id: a.id,
      nombre: a.nombre,
      peso: formatoPeso(a.bytes),
      archivoId: a.id,
      intentoNumero: intento.numero,
    }))),
    [intentos],
  )
  const archivosDisponibles = archivosDeIntentos.length > 0
    ? archivosDeIntentos
    : entrega.archivos.map(a => ({ ...a, intentoNumero: 1 }))
  const archivo = archivosDisponibles.find(a => a.id === archivoId)
    ?? archivosDisponibles.find(a => esPrevisualizable(a.nombre))
    ?? archivosDisponibles[0]
  const editandoNota = alumnoEditandoNotaId === alumnoId
  const criterios = criteriosDeActividad(actividad?.consigna ?? [])
  const criteriosCumplidos = criteriosPorAlumno[alumnoId] ?? entrega.entrega?.criteriosCumplidos ?? []
  const notasGrupoCompletas = miembrosGrupo.length > 0 && miembrosGrupo.every((miembro) => {
    const valor = notas[miembro.alumnoId] ?? (miembro.nota !== null ? String(miembro.nota) : '')
    return valor.trim() !== ''
  })

  /** Solo admite enteros dentro de la escala; vacío borra la nota. */
  const escribirNota = (valor: string) => {
    if (!alumno) return
    if (valor === '') {
      setNotas(prev => ({ ...prev, [alumno.alumnoId]: '' }))
      return
    }
    const n = Number(valor)
    if (!Number.isInteger(n) || n < 0 || n > NOTA_MAXIMA) return
    setNotas(prev => ({ ...prev, [alumno.alumnoId]: String(n) }))
  }

  const guardar = async () => {
    if (grupal) {
      if (!alumno?.grupoId || !tareaId || !notasGrupoCompletas) return
      const resultado = await calificarGrupo.ejecutar({
        actividadId: tareaId,
        grupoId: alumno.grupoId,
        notas: miembrosGrupo.map((miembro) => ({
          alumnoId: miembro.alumnoId,
          nota: Number(notas[miembro.alumnoId] ?? miembro.nota),
        })),
        ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
        criteriosCumplidos,
      })
      if (resultado) irA(1)
      return
    }
    if (!alumno?.entregaId || !notaEscrita.trim()) return
    const resultado = await calificar.ejecutar({
      entregaId: alumno.entregaId,
      nota: Number(notaEscrita),
      ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
      criteriosCumplidos,
    })
    /* Si falló, el aviso de abajo lo cuenta y el docente sigue en el mismo alumno. */
    if (!resultado) return
    /* Corregir es una fila: al cerrar uno se pasa al que sigue. En el último
       no hay a dónde ir y se queda donde está. */
    irA(1)
  }

  const primeraCarga = cargando && alumnos.length === 0

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background pb-20 md:pb-0">
          {/* ── Cabecera de la tarea ─────────────────────────────── */}
          <header className={`flex shrink-0 items-center gap-3 py-4 ${SANGRIA}`}>
            <button
              type="button"
              onClick={() => navegar(`/clases/${cursoId}/material`)}
              aria-label="Salir de la calificación"
              title="Salir de la calificación"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>

            <div className="flex min-w-0 flex-1 flex-col">
              <h1 className="min-w-0 truncate text-2xl font-semibold leading-8 text-on-surface">
                {actividad?.titulo ?? 'Revisión de entregas'}
              </h1>
              <p className="truncate text-[13px] font-medium leading-5 text-on-surface-variant">
                {actividad?.tipo === 'tarea_libre' ? 'Tarea no calificada' : 'Tarea calificada'}
                {consigna ? ` · ${consigna}` : ''}
              </p>
            </div>

            <span className="flex h-9 shrink-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-[13px] font-semibold leading-5 text-on-surface shadow-xs">
              {calificados} de {alumnos.length} {grupal ? 'grupos calificados' : 'estudiantes calificados'}
            </span>
          </header>

          <div className={SANGRIA}>
            <EstadoCarga
              cargando={cargando && !primeraCarga}
              error={error}
              recargar={recargar}
              que="las entregas"
            />
          </div>

          {!alumno ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6">
              <Clock size={28} strokeWidth={1.5} className="text-on-surface-variant" />
              <p className="text-center text-sm font-medium text-on-surface-variant">
                {primeraCarga
                  ? 'Cargando la clase…'
                  : 'Esta sección todavía no tiene alumnos matriculados.'}
              </p>
            </div>
          ) : (
            /* ── Cuerpo: calificación + entrega ───────────────────── */
            <div className={`flex min-h-0 flex-1 overflow-hidden pb-4 ${SANGRIA}`}>
              {/* Izquierda: todo lo que el docente completa para poner la nota. */}
              <aside className="flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-low dark:bg-background lg:mr-5 lg:w-[440px]">
                {/* Selector de alumno — franja blanca fija, como los filtros del
                    temario del curso. */}
                <div className="shrink-0 border-b border-outline-variant bg-surface p-3">
                  <SelectorAlumno
                    alumnos={alumnos}
                    alumno={alumno}
                    onElegir={elegir}
                    onAnterior={() => irA(-1)}
                    onSiguiente={() => irA(1)}
                    hayAnterior={indice > 0}
                    haySiguiente={indice < alumnos.length - 1}
                    grupal={grupal}
                  />
                </div>

                <div className="scroll-con-flechas mb-1.5 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4">
                  {/* Encabezado de la corrección */}
                  <div className="flex shrink-0 flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-[15px] font-bold leading-5 text-on-surface">
                        Calificación
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${TONO[alumno.estado]}`}
                      >
                        {alumno.estado}
                      </span>
                    </div>
                    <p className="text-xs font-normal leading-4 text-on-surface-variant">
                      Criterio de la nota final: la nota más reciente
                    </p>
                  </div>

                  {/* La entrega es compartida; cada integrante recibe su propia nota. */}
                  {grupal ? (
                    <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Nota de cada integrante</h3>
                      {miembrosGrupo.map((miembro) => (
                        <label key={miembro.alumnoId} className="flex items-center justify-between gap-3 text-sm text-on-surface">
                          <span className="min-w-0 flex-1 truncate">{miembro.lider ? '👑 ' : ''}{miembro.nombre}</span>
                          <input
                            type="number" min={0} max={NOTA_MAXIMA} inputMode="numeric"
                            aria-label={`Nota de ${miembro.nombre}`}
                            disabled={!alumno.entrego}
                            value={notas[miembro.alumnoId] ?? (miembro.nota !== null ? String(miembro.nota) : '')}
                            onChange={(evento) => {
                              const valor = evento.target.value
                              if (valor !== '' && (!Number.isInteger(Number(valor)) || Number(valor) < 0 || Number(valor) > NOTA_MAXIMA)) return
                              setNotas((prev) => ({ ...prev, [miembro.alumnoId]: valor }))
                            }}
                            className="w-16 rounded-lg border border-outline-variant bg-surface-container-low px-2 py-2 text-center font-bold outline-none focus:border-primary disabled:opacity-40"
                          />
                          <span className="text-on-surface-variant">/ 20</span>
                        </label>
                      ))}
                    </div>
                  ) : editandoNota || notaEscrita ? (
                    <div className="flex shrink-0 flex-col gap-2 rounded-2xl border border-outline-variant bg-surface p-4">
                      <label
                        htmlFor="nota"
                        className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        Nota de la entrega
                      </label>
                      <div className="flex items-baseline gap-2">
                        <input
                          id="nota"
                          type="number"
                          min={0}
                          max={NOTA_MAXIMA}
                          inputMode="numeric"
                          autoFocus
                          disabled={!alumno.entrego}
                          value={notaEscrita}
                          onChange={e => escribirNota(e.target.value)}
                          placeholder="0"
                          className="w-20 rounded-[7px] border border-outline-variant bg-surface-container-low px-3 py-2 text-center text-2xl font-bold text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary disabled:opacity-40"
                        />
                        <span className="text-2xl font-bold leading-8 text-on-surface-variant">
                          / {NOTA_MAXIMA}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAlumnoEditandoNotaId(alumno.alumnoId)}
                      disabled={!alumno.entrego}
                      className="flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Ingresar nota
                    </button>
                  )}

                  {/* Comentario de la calificación */}
                  <div className="flex shrink-0 flex-col gap-2">
                    <label
                      htmlFor="comentario"
                      className="text-[13px] font-semibold leading-5 text-on-surface"
                    >
                      Agrega comentarios{' '}
                      <span className="font-normal text-on-surface-variant">(opcional)</span>
                    </label>
                    <textarea
                      id="comentario"
                      rows={5}
                      disabled={!alumno.entrego}
                      value={comentario}
                      onChange={e =>
                        setComentarios(prev => ({
                          ...prev,
                          [alumno.alumnoId]: e.target.value,
                        }))
                      }
                      placeholder="Ingresa el feedback para el alumno…"
                      className="w-full resize-none rounded-2xl border border-outline-variant bg-surface p-3 text-sm leading-6 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary disabled:opacity-40"
                    />
                  </div>

                  {/* Criterios que el docente marca al revisar. */}
                  {criterios.length > 0 && (
                    <div className="flex shrink-0 flex-col gap-2">
                      <h3 className="text-[13px] font-semibold leading-5 text-on-surface">
                        Criterios de evaluación
                      </h3>
                      <div className="flex flex-col gap-2">
                        {criterios.map(criterio => {
                          const marcado = criteriosCumplidos.includes(criterio)
                          return (
                            <label
                              key={criterio}
                              className="flex cursor-pointer items-start gap-2 rounded-[10px] border border-outline-variant bg-surface p-3 text-[13px] leading-5 text-on-surface"
                            >
                              <input
                                type="checkbox"
                                checked={marcado}
                                disabled={!alumno.entrego}
                                onChange={() =>
                                  setCriteriosPorAlumno(prev => ({
                                    ...prev,
                                    [alumnoId]: marcado
                                      ? criteriosCumplidos.filter(c => c !== criterio)
                                      : [...criteriosCumplidos, criterio],
                                  }))
                                }
                                className="mt-1 accent-primary"
                              />
                              {criterio}
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {(calificar.error || calificarGrupo.error) && (
                    <p className="shrink-0 rounded-[10px] border border-error/30 bg-error-container p-3 text-[13px] font-medium leading-5 text-on-error-container">
                      No se pudo guardar la nota. Probá de nuevo.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void guardar()}
                    disabled={!alumno.entrego || (grupal ? !notasGrupoCompletas : !notaEscrita.trim()) || calificar.enCurso || calificarGrupo.enCurso}
                    className="flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {calificar.enCurso || calificarGrupo.enCurso ? 'Guardando…' : grupal ? 'Guardar notas del grupo' : 'Guardar calificación'}
                  </button>
                </div>
              </aside>

              {/* Derecha: lo que entregó el alumno. */}
              <div className="hidden min-w-0 flex-1 flex-col lg:flex">
                <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-surface">
                  <div className="scroll-con-flechas mb-3 mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {!alumno.entrego ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-16">
                        <Clock size={28} strokeWidth={1.5} className="text-on-surface-variant" />
                        <p className="text-center text-sm font-medium text-on-surface-variant">
                          {alumno.nombre} todavía no entregó esta tarea.
                        </p>
                      </div>
                    ) : (
                      <article className="flex flex-col gap-5 p-5">
                        {/* Quién entregó y cuándo */}
                        <div className="flex items-center gap-3">
                          <AvatarPersona nombre={entrega.entrega?.presentadoPor?.nombre ?? alumno.nombre} avatar={alumno.avatar} tam={40} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold leading-5 text-on-surface">
                              {grupal && entrega.entrega?.presentadoPor ? `Presentó ${entrega.entrega.presentadoPor.nombre} para ${alumno.nombre}` : alumno.nombre}
                            </p>
                            <p className="truncate text-xs font-medium leading-4 text-on-surface-variant">
                              {alumno.entregadoEl}
                            </p>
                          </div>
                        </div>

                        {intentos.map(intento => (
                          <section key={intento.id} className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                            <div className="flex items-center justify-between gap-3">
                              <h3 className="text-sm font-bold text-on-surface">Intento {intento.numero}</h3>
                              <span className="text-xs text-on-surface-variant">
                                {new Date(intento.entregadoEn).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                            </div>
                            {intento.texto && (
                              <TextoConEnlaces texto={intento.texto} className="text-sm leading-6 text-on-surface" />
                            )}
                            {intento.archivos.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {intento.archivos.map(a => {
                                  const sePuedeVer = esPrevisualizable(a.nombre)
                                  const activo = a.id === archivo?.id
                                  return (
                                    <button
                                      key={a.id}
                                      type="button"
                                      onClick={() => sePuedeVer
                                        ? setArchivosPorAlumno(prev => ({ ...prev, [alumno.alumnoId]: a.id }))
                                        : void guardarArchivo(a.id, a.nombre)}
                                      aria-pressed={sePuedeVer ? activo : undefined}
                                      title={sePuedeVer ? `Previsualizar ${a.nombre}` : `Descargar ${a.nombre}`}
                                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                                        activo && sePuedeVer
                                          ? 'border-primary bg-primary-container text-primary'
                                          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
                                      }`}
                                    >
                                      <FileText size={15} />
                                      <span className="max-w-[220px] truncate">{a.nombre}</span>
                                      {!sePuedeVer && <Download size={14} className="text-on-surface-variant" />}
                                    </button>
                                  )
                                })}
                              </div>
                            )}
                          </section>
                        ))}

                        {/* Las entregas anteriores a la migración no tienen
                            historial de intentos; conservan sus archivos acá. */}
                        {intentos.length === 0 && entrega.archivos.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {entrega.archivos.map(a => {
                              const activo = a.id === (archivo?.id ?? '')
                              return (
                                <button
                                  key={a.id}
                                  type="button"
                                  onClick={() =>
                                    setArchivosPorAlumno(prev => ({
                                      ...prev,
                                      [alumno.alumnoId]: a.id,
                                    }))
                                  }
                                  aria-pressed={activo}
                                  className={`flex h-9 items-center gap-2 rounded-[7px] border px-3 text-[13px] font-semibold leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                                    activo
                                      ? 'border-primary bg-primary-container text-primary'
                                      : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
                                  }`}
                                >
                                  <FileText size={16} strokeWidth={1.75} className="shrink-0" />
                                  <span className="max-w-[220px] truncate">{a.nombre}</span>
                                  <span className="shrink-0 text-xs font-normal text-on-surface-variant">
                                    {a.peso}
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {/* Vista previa del archivo elegido: el docente lo lee
                            acá y solo descarga si quiere quedárselo. */}
                        {archivo && esPrevisualizable(archivo.nombre) ? (
                          <VistaPreviaArchivo archivo={archivo} />
                        ) : (
                          !entrega.entrega?.texto && archivosDisponibles.length === 0 && (
                            <p className="text-sm font-normal leading-6 text-on-surface-variant">
                              La entrega no trae archivos ni texto.
                            </p>
                          )
                        )}
                      </article>
                    )}
                  </div>
                </section>

                {/* ── Paso entre alumnos ──────────────────────────── */}
                <div className="flex shrink-0 items-center gap-4 pt-4">
                  <span className="shrink-0 text-sm font-medium text-on-surface">
                    {indice + 1} de {alumnos.length}
                  </span>
                  <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-container">
                    <div
                      className="h-full rounded-full bg-inverse-surface transition-[width] duration-500 ease-out"
                      style={{
                        width: `${((indice + 1) / alumnos.length) * 100}%`,
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => irA(-1)}
                    disabled={indice <= 0}
                    className="h-9 shrink-0 rounded-[7px] border border-outline-variant bg-surface px-5 text-sm font-semibold text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => irA(1)}
                    disabled={indice >= alumnos.length - 1}
                    className="h-9 shrink-0 rounded-[7px] bg-action px-5 text-sm font-semibold text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/* ── Selector de alumno ──────────────────────────────────────────────── */

/**
 * Desplegable con la lista de la clase. Cada fila lleva sus iniciales, el
 * nombre y en qué punto está su corrección; arriba, las píldoras filtran por
 * ese mismo estado. Las flechas de los costados pasan al alumno anterior o al
 * siguiente sin abrir la lista.
 */
export function SelectorAlumno({
  alumnos,
  alumno,
  onElegir,
  onAnterior,
  onSiguiente,
  hayAnterior,
  haySiguiente,
  grupal = false,
}: {
  alumnos: AlumnoRevision[]
  alumno: AlumnoRevision
  onElegir: (alumnoId: string) => void
  onAnterior: () => void
  onSiguiente: () => void
  hayAnterior: boolean
  haySiguiente: boolean
  grupal?: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('Todos')
  const [busqueda, setBusqueda] = useState('')
  const caja = useRef<HTMLDivElement>(null)

  /* Se cierra al pulsar fuera o con Escape, igual que el menú de cuenta. */
  useEffect(() => {
    if (!abierto) return

    const fuera = (e: MouseEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }

    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierto])

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return alumnos
      .filter(a => {
        if (filtro === 'Por calificar') return a.estado === 'Por calificar'
        if (filtro === 'Calificados') return a.estado === 'Calificado'
        if (filtro === 'Sin entrega') return a.estado === 'Sin entrega'
        return true
      })
      .filter(a => !texto || a.nombre.toLowerCase().includes(texto))
  }, [alumnos, filtro, busqueda])

  return (
    <div className="flex items-center gap-1.5">
      <FlechaAlumno
        hacia="anterior"
        onClick={onAnterior}
        deshabilitada={!hayAnterior}
      />

      <div ref={caja} className="relative min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setAbierto(a => !a)}
          aria-expanded={abierto}
          aria-haspopup="listbox"
          className="flex h-11 w-full items-center gap-2.5 rounded-[10px] border border-outline-variant bg-surface px-3 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          <AvatarPersona nombre={alumno.nombre} avatar={alumno.avatar} tam={28} />
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-5 text-on-surface">
            {alumno.nombre}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold leading-4 ${TONO[alumno.estado]}`}
          >
            {alumno.estado}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            className={`shrink-0 text-on-surface-variant transition-transform ${abierto ? 'rotate-180' : ''}`}
          />
        </button>

        {abierto && (
          <div
            role="listbox"
            className="absolute inset-x-0 top-[calc(100%+6px)] z-30 flex max-h-[380px] flex-col overflow-hidden rounded-[14px] border border-outline-variant bg-surface shadow-lg"
          >
            <div className="flex shrink-0 flex-col gap-2 border-b border-outline-variant p-2.5">
              <label className="flex h-9 items-center gap-2 rounded-[8px] border border-outline-variant bg-surface-container-low px-2.5">
                <Search size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
                <input
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                  placeholder={grupal ? 'Buscar grupo…' : 'Buscar alumno…'}
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-on-surface outline-none placeholder:text-on-surface-variant"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {FILTROS.map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFiltro(f)}
                    aria-pressed={filtro === f}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                      filtro === f
                        ? 'bg-inverse-surface text-inverse-on-surface'
                        : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
              {visibles.length === 0 ? (
                <p className="px-2.5 py-4 text-center text-[13px] font-medium text-on-surface-variant">
                  Nadie coincide con ese filtro.
                </p>
              ) : (
                visibles.map(a => (
                  <button
                    key={a.alumnoId}
                    type="button"
                    role="option"
                    aria-selected={a.alumnoId === alumno.alumnoId}
                    onClick={() => {
                      onElegir(a.alumnoId)
                      setAbierto(false)
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                      a.alumnoId === alumno.alumnoId
                        ? 'bg-surface-container'
                        : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <AvatarPersona nombre={a.nombre} avatar={a.avatar} tam={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold leading-5 text-on-surface">
                        {a.nombre}
                      </span>
                      <span className="block truncate text-[11px] font-normal leading-4 text-on-surface-variant">
                        {a.codigo}
                        {a.nota !== null ? ` · ${a.nota} / ${NOTA_MAXIMA}` : ''}
                      </span>
                    </span>
                    {a.estado === 'Calificado' && (
                      <Check size={15} strokeWidth={2.5} className="shrink-0 text-success" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <FlechaAlumno
        hacia="siguiente"
        onClick={onSiguiente}
        deshabilitada={!haySiguiente}
      />
    </div>
  )
}

function FlechaAlumno({
  hacia,
  onClick,
  deshabilitada,
}: {
  hacia: 'anterior' | 'siguiente'
  onClick: () => void
  deshabilitada: boolean
}) {
  const Icono = hacia === 'anterior' ? ChevronLeft : ChevronRight

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitada}
      aria-label={hacia === 'anterior' ? 'Alumno anterior' : 'Alumno siguiente'}
      className="flex h-11 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Icono size={16} strokeWidth={1.75} />
    </button>
  )
}
