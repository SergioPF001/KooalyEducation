import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Circle, CircleCheck, CircleX, Clock } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import AvatarPersona from '../../components/mensajeria/AvatarPersona'
import {
  EstadoCarga,
  formatoPeso,
  VistaPreviaArchivo,
  type IntentoRevision,
} from '@kooaly/api'
import { SelectorAlumno } from './TareaRevisionPage'
import {
  NOTA_MAXIMA,
  useIntentoDe,
  useRevision,
  type EstadoRevision,
} from '../../datos/revision'

/** Un tono por estado, el mismo que usa el panel de actividades del inicio. */
const TONO: Record<EstadoRevision, string> = {
  'Por calificar': 'bg-primary-container text-primary',
  Calificado: 'bg-success-container text-on-success-container',
  'Sin entrega': 'bg-error-container text-on-error-container',
}

/** Sangría lateral, la misma que usa la página del curso. */
const SANGRIA = 'px-6'

type PreguntaRevisada = IntentoRevision['preguntas'][number]

/** Puntos para leer: sin los restos de sumar decimales, como 0.30000000000000004. */
const pts = (n: number) => String(Number(n.toFixed(2)))

/**
 * Corrección de una evaluación, alumno por alumno.
 *
 * Las de alternativas ya vienen corregidas del servidor —se puntúan al
 * enviarse, porque su respuesta es segura—; las de escribir y adjuntar las
 * evalúa el docente leyendo lo que respondió. La nota la escribe el docente:
 * mientras el campo está vacío muestra, difuminados, los puntos que el alumno
 * ya sacó con las de marcar en su último intento, que es el que cuenta.
 *
 * Si rindió más de una vez, cada intento se puede abrir para ver qué
 * respondió en él.
 */
export default function EvaluacionRevisionPage() {
  const { cursoId, evaluacionId } = useParams()
  const navegar = useNavigate()

  const {
    actividad,
    consigna,
    alumnos,
    alumno,
    indice,
    calificados,
    elegir,
    irA,
    calificar,
    cargando,
    error,
    recargar,
  } = useRevision(cursoId, evaluacionId)

  /** El intento que se está mirando, por alumno; sin elegir, el último. */
  const [intentoElegido, setIntentoElegido] = useState<Record<string, number>>({})
  const { intento, cargando: cargandoIntento } = useIntentoDe(
    evaluacionId,
    alumno?.alumnoId ?? null,
    intentoElegido[alumno?.alumnoId ?? '']
  )

  /** Nota escrita y comentario, por alumno. */
  const [notas, setNotas] = useState<Record<string, string>>({})
  const [comentarios, setComentarios] = useState<Record<string, string>>({})

  /* Lo seguro: los puntos de las de marcar del último intento, que es el que
     cuenta para la nota. Sale de la lista de intentos y no del que se esté
     mirando, para que abrir uno anterior no cambie la referencia. */
  const asegurado = intento?.intentos.at(-1)?.puntaje ?? alumno?.puntajeIntento ?? null

  /* Lo que el docente escribió en esta sesión y, si no, la nota ya guardada.
     Sin ninguna de las dos el campo queda vacío y muestra lo asegurado. */
  const escrita = notas[alumno?.alumnoId ?? '']
  const guardada = alumno?.nota
  const nota = escrita ?? (guardada === null || guardada === undefined ? '' : String(guardada))

  const comentario =
    comentarios[alumno?.alumnoId ?? ''] ?? ''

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
    if (!alumno?.entregaId) return
    const resultado = await calificar.ejecutar({
      entregaId: alumno.entregaId,
      nota: Number(nota),
      ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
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
          {/* ── Cabecera de la evaluación ────────────────────────── */}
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
                {actividad?.titulo ?? 'Revisión de la evaluación'}
              </h1>
              <p className="truncate text-[13px] font-medium leading-5 text-on-surface-variant">
                Evaluación{consigna ? ` · ${consigna}` : ''}
              </p>
            </div>

            <span className="flex h-9 shrink-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-[13px] font-semibold leading-5 text-on-surface shadow-xs">
              {calificados} de {alumnos.length} estudiantes calificados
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
            /* ── Cuerpo: calificación + respuestas ────────────────── */
            <div className={`flex min-h-0 flex-1 overflow-hidden pb-4 ${SANGRIA}`}>
              {/* Izquierda: todo lo que el docente completa para poner la nota. */}
              <aside className="flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-low dark:bg-background lg:mr-5 lg:w-[440px]">
                <div className="shrink-0 border-b border-outline-variant bg-surface p-3">
                  <SelectorAlumno
                    alumnos={alumnos}
                    alumno={alumno}
                    onElegir={elegir}
                    onAnterior={() => irA(-1)}
                    onSiguiente={() => irA(1)}
                    hayAnterior={indice > 0}
                    haySiguiente={indice < alumnos.length - 1}
                  />
                </div>

                <div className="scroll-con-flechas mb-1.5 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4">
                  {/* Encabezado de la corrección */}
                  <div className="flex shrink-0 flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-[15px] font-bold leading-5 text-on-surface">
                        Calificación de la evaluación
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

                  {/* Nota — sale de las preguntas y se puede ajustar a mano */}
                  <div className="flex shrink-0 flex-col gap-2 rounded-2xl border border-outline-variant bg-surface p-4">
                    <label
                      htmlFor="nota"
                      className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                    >
                      Nota de la evaluación
                    </label>
                    <div className="flex items-baseline gap-2">
                      <input
                        id="nota"
                        type="number"
                        min={0}
                        max={NOTA_MAXIMA}
                        inputMode="numeric"
                        disabled={!alumno.entrego}
                        value={alumno.entrego ? nota : ''}
                        onChange={e => escribirNota(e.target.value)}
                        /* Lo asegurado va como placeholder: se ve difuminado
                           y no cuenta como nota hasta que el docente escribe
                           una. */
                        placeholder={
                          alumno.entrego && asegurado !== null && asegurado > 0
                            ? pts(asegurado)
                            : undefined
                        }
                        aria-label={
                          asegurado !== null && asegurado > 0
                            ? `Nota de la evaluación. Con las de marcar ya tiene ${pts(asegurado)} puntos`
                            : 'Nota de la evaluación'
                        }
                        className="w-20 rounded-[7px] border border-outline-variant bg-surface-container-low px-3 py-2 text-center text-2xl font-bold text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/45 focus:border-primary disabled:opacity-40"
                      />
                      <span className="text-2xl font-bold leading-8 text-on-surface-variant">
                        / {NOTA_MAXIMA}
                      </span>
                    </div>
                  </div>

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

                  {calificar.error && (
                    <p className="shrink-0 rounded-[10px] border border-error/30 bg-error-container p-3 text-[13px] font-medium leading-5 text-on-error-container">
                      No se pudo guardar la nota. Probá de nuevo.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void guardar()}
                    disabled={!alumno.entrego || calificar.enCurso || nota === ''}
                    className="flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {calificar.enCurso ? 'Guardando…' : 'Guardar calificación'}
                  </button>
                </div>
              </aside>

              {/* Derecha: lo que respondió el alumno. */}
              <div className="hidden min-w-0 flex-1 flex-col lg:flex">
                <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-surface">
                  <div className="scroll-con-flechas mb-3 mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {!alumno.entrego ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-16">
                        <Clock size={28} strokeWidth={1.5} className="text-on-surface-variant" />
                        <p className="text-center text-sm font-medium text-on-surface-variant">
                          {alumno.nombre} todavía no rindió esta evaluación.
                        </p>
                      </div>
                    ) : cargandoIntento && !intento ? (
                      <p className="px-5 py-6 text-sm font-medium text-on-surface-variant">
                        Cargando las respuestas…
                      </p>
                    ) : !intento ? (
                      <p className="px-5 py-6 text-sm font-medium text-on-surface-variant">
                        No hay un intento enviado para este alumno.
                      </p>
                    ) : (
                      <article className="flex flex-col gap-5 p-5">
                        {/* Quién rindió y cuándo */}
                        <div className="flex items-center gap-3">
                          <AvatarPersona nombre={alumno.nombre} avatar={alumno.avatar} tam={40} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold leading-5 text-on-surface">
                              {alumno.nombre}
                            </p>
                            <p className="truncate text-xs font-medium leading-4 text-on-surface-variant">
                              {alumno.entregadoEl}
                              {intento.intentos.length > 1
                                ? ` · ${intento.intentos.length} intentos`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {/* Un intento por pestaña. */}
                        {intento.intentos.length > 1 && (
                          <PestanasIntentos
                            intentos={intento.intentos}
                            actual={intento.numero}
                            onElegir={numero =>
                              setIntentoElegido(prev => ({
                                ...prev,
                                [alumno.alumnoId]: numero,
                              }))
                            }
                          />
                        )}

                        {intento.preguntas.map((pregunta, i) => (
                          <RespuestaPregunta
                            key={pregunta.id}
                            pregunta={pregunta}
                            numero={i + 1}
                          />
                        ))}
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

/* ── Respuesta del alumno ────────────────────────────────────────────── */

/**
 * Una pregunta con lo que contestó el alumno. Las de alternativas se corrigen
 * solas —verde la correcta, rojo la elegida si erró—; las otras dos quedan a
 * la vista para que el docente les ponga los puntos en el panel de la
 * izquierda.
 */
function RespuestaPregunta({
  pregunta,
  numero,
}: {
  pregunta: PreguntaRevisada
  numero: number
}) {
  const auto = pregunta.tipo === 'opcion'
  const acerto = auto && (pregunta.obtenido ?? 0) > 0

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            Pregunta {numero}
          </span>
          <span className="block text-sm font-bold leading-6 text-on-surface">
            {pregunta.enunciado}
          </span>
          {pregunta.ayuda && (
            <span className="mt-1 block whitespace-pre-wrap text-[13px] font-normal leading-5 text-on-surface-variant">
              {pregunta.ayuda}
            </span>
          )}
        </span>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${
            !auto
              ? 'bg-surface-container text-on-surface-variant'
              : acerto
                ? 'bg-success-container text-on-success-container'
                : 'bg-error-container text-on-error-container'
          }`}
        >
          {!auto
            ? `A mano · ${pregunta.puntaje} pts`
            : `${pregunta.obtenido ?? 0} / ${pregunta.puntaje} pts`}
        </span>
      </div>

      {auto && (
        <ul className="flex flex-col gap-1.5">
          {pregunta.opciones.map(opcion => (
            <li
              key={opcion.id}
              className={`flex items-center gap-2.5 rounded-[10px] border px-3 py-2 ${
                opcion.esCorrecta
                  ? 'border-success bg-success-container'
                  : opcion.marcada
                    ? 'border-error bg-error-container'
                    : 'border-outline-variant bg-surface'
              }`}
            >
              {opcion.esCorrecta ? (
                <CircleCheck size={16} strokeWidth={2} className="shrink-0 text-success" />
              ) : opcion.marcada ? (
                <CircleX size={16} strokeWidth={2} className="shrink-0 text-error" />
              ) : (
                <Circle size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
              )}

              <span className="min-w-0 flex-1 text-sm font-medium text-on-surface">
                {opcion.texto}
              </span>

              {opcion.marcada && (
                <span className="shrink-0 text-xs font-bold text-on-surface-variant">
                  Su respuesta
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {pregunta.tipo === 'texto' &&
        (pregunta.texto ? (
          <p className="rounded-[10px] border border-outline-variant bg-surface p-3 text-sm leading-6 text-on-surface">
            {pregunta.texto}
          </p>
        ) : (
          <p className="rounded-[10px] border border-dashed border-outline-variant p-3 text-sm italic leading-6 text-on-surface-variant">
            La dejó en blanco.
          </p>
        ))}

      {pregunta.tipo === 'archivo' &&
        (pregunta.archivos.length > 0 ? (
          /* Se ven acá mismo, uno debajo del otro; el propio visor de cada
             uno ofrece la descarga. Puede haber más de un adjunto. */
          <div className="flex flex-col gap-3">
            {pregunta.archivos.map(archivo => (
              <VistaPreviaArchivo
                key={archivo.id}
                archivo={{
                  id: archivo.id,
                  archivoId: archivo.id,
                  nombre: archivo.nombre,
                  peso: formatoPeso(archivo.bytes),
                }}
                alto="h-[420px]"
              />
            ))}
          </div>
        ) : (
          <p className="rounded-[10px] border border-dashed border-outline-variant p-3 text-sm italic leading-6 text-on-surface-variant">
            No adjuntó ningún archivo.
          </p>
        ))}
    </section>
  )
}

/** Los intentos enviados, uno por pestaña, con cuándo se envió cada uno. */
function PestanasIntentos({
  intentos,
  actual,
  onElegir,
}: {
  intentos: IntentoRevision['intentos']
  actual: number
  onElegir: (numero: number) => void
}) {
  return (
    <div role="tablist" aria-label="Intentos del alumno" className="flex flex-wrap gap-2">
      {intentos.map(i => {
        const elegido = i.numero === actual
        const hora = new Date(i.enviadoEn).toLocaleString('es-PE', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
        return (
          <button
            key={i.numero}
            type="button"
            role="tab"
            aria-selected={elegido}
            onClick={() => onElegir(i.numero)}
            className={`flex flex-col items-start rounded-[10px] border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              elegido
                ? 'border-primary bg-primary-container text-primary'
                : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
            }`}
          >
            <span className="text-[13px] font-semibold leading-5">
              Intento {i.numero}
            </span>
            <span
              className={`text-[11px] font-medium leading-4 ${
                elegido ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              {hora}
            </span>
          </button>
        )
      })}
    </div>
  )
}
