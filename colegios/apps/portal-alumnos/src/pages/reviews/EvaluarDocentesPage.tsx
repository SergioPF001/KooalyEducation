import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, CircleCheck, ClipboardList, LoaderCircle, Lock, ShieldCheck } from 'lucide-react'
import {
  api,
  CRITERIOS_RESENA,
  EstadoCarga,
  EstadoVacio,
  Esqueleto,
  mensajeAmable,
  useConsulta,
  type CriterioResena,
  type DocenteParaResenar,
  type PuntajesResena,
} from '@kooaly/api'
import TopNavBar from '../../components/layout/TopNavBar'
import { TITULO_PAGINA } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Evaluar a mis docentes: la encuesta de fin de año.

   Una tarjeta por curso, con su docente. Al abrirla, siete
   aspectos del 1 al 10 y tres campos para decir con sus palabras
   lo que valora y lo que cambiaría. Se puede corregir mientras la
   encuesta siga abierta. Es anónima: el colegio ve el curso, no
   quién la escribió, y el docente no la ve.
   ──────────────────────────────────────────────────────────── */

const ESCALA = Array.from({ length: 10 }, (_, i) => i + 1)

export default function EvaluarDocentesPage() {
  const estado = useConsulta(senal => api.estadoEncuesta(senal), [], { temas: ['resenas'] })
  const docentes = useConsulta(senal => api.docentesParaResenar(senal), [], {
    temas: ['resenas', 'programacion', 'matricula'],
  })
  const lista = docentes.datos ?? []
  const enviadas = lista.filter(d => d.enviada).length
  const [abierto, setAbierto] = useState<string | null>(null)
  /* Sin elección, abre el primero que falta: es por donde se empieza. */
  const abiertoId = abierto ?? lista.find(d => !d.enviada)?.asignacionId ?? null

  const abierta = estado.datos?.abierta ?? false

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="flex w-full flex-col gap-6 px-6 pb-10 pt-8 sm:px-7">
            <div className="flex max-w-[768px] flex-col gap-2">
              <h1 className={TITULO_PAGINA}>Encuestas</h1>
              <p className="text-base font-medium leading-6 text-on-surface-variant">
                Comparte tu experiencia con tus docentes y ayúdanos a mejorar la enseñanza.
              </p>
            </div>

            {(docentes.error || estado.error) && (
              <EstadoCarga
                cargando={false}
                error={docentes.error ?? estado.error}
                recargar={() => { docentes.recargar(); estado.recargar() }}
                que="las encuestas"
              />
            )}

            <div className="flex w-full max-w-[1120px] flex-col gap-6">
              {estado.datos && !abierta ? (
                <section className="rounded-[14px] border border-outline-variant bg-surface">
                  <EstadoVacio
                    Icono={Lock}
                    titulo="La encuesta no está abierta"
                    descripcion="Se abre al cierre del último periodo del año. Te avisaremos en el menú cuando puedas responderla."
                  />
                  <Link to="/home" className="mb-6 block text-center text-sm font-semibold text-primary hover:underline">
                    Volver a mis cursos
                  </Link>
                </section>
              ) : (estado.cargando || docentes.cargando) && lista.length === 0 ? (
                <div className="flex flex-col gap-4">
                  <Esqueleto className="h-40 w-full rounded-[14px]" />
                  {[0, 1, 2].map(i => (
                    <Esqueleto key={i} className="h-[84px] w-full rounded-[14px]" />
                  ))}
                </div>
              ) : lista.length === 0 ? (
                <section className="rounded-[14px] border border-outline-variant bg-surface">
                  <EstadoVacio Icono={ClipboardList} titulo="No hay encuestas disponibles" descripcion="Cuando tengas cursos con docente asignado, sus encuestas aparecerán aquí." />
                </section>
              ) : (
                <>
                  <section aria-label="Avance de la evaluación docente" className="flex flex-col gap-4 rounded-[14px] border border-outline-variant bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <h2 className="text-lg font-semibold leading-6 text-on-surface">Evaluación docente</h2>
                        <p className="text-sm leading-5 text-on-surface-variant">Califica cada aspecto del 1 al 10. Puedes actualizar tus respuestas mientras la encuesta esté abierta.</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface-container px-3 py-1 text-xs font-medium tabular-nums text-on-surface-variant">
                        {enviadas} de {lista.length} {lista.length === 1 ? 'completada' : 'completadas'}
                      </span>
                    </div>
                    <div role="progressbar" aria-label="Encuestas completadas" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={enviadas} className="h-1.5 overflow-hidden rounded-full bg-surface-container">
                      <div
                        className="h-full rounded-full bg-action transition-[width] duration-300 motion-reduce:transition-none"
                        style={{ width: `${(enviadas / lista.length) * 100}%` }}
                      />
                    </div>
                    <p className="flex items-start gap-2 border-t border-outline-variant pt-4 text-sm leading-5 text-on-surface-variant">
                      <ShieldCheck size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                      <span>Tu reseña es <strong className="font-semibold text-on-surface">anónima</strong>: el colegio no ve tu nombre y tus docentes no la ven.</span>
                    </p>
                  </section>

                  <ul className="flex flex-col gap-4">
                    {lista.map(docente => (
                      <li key={docente.asignacionId}>
                        <TarjetaDocente
                          docente={docente}
                          abierta={abiertoId === docente.asignacionId}
                          onAlternar={() =>
                            setAbierto(abiertoId === docente.asignacionId ? '' : docente.asignacionId)
                          }
                          onGuardada={() => {
                            docentes.recargar()
                            estado.recargar()
                            /* Se pasa al siguiente que falta, si queda alguno. */
                            const siguiente = lista.find(d => !d.enviada && d.asignacionId !== docente.asignacionId)
                            setAbierto(siguiente?.asignacionId ?? '')
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </main>

      </div>
    </div>
  )
}

function TarjetaDocente({
  docente,
  abierta,
  onAlternar,
  onGuardada,
}: {
  docente: DocenteParaResenar
  abierta: boolean
  onAlternar: () => void
  onGuardada: () => void
}) {
  return (
    <article className="overflow-hidden rounded-[14px] border border-outline-variant bg-surface">
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierta}
        className="flex w-full items-center gap-3 px-5 py-5 text-left outline-none transition-colors hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container text-sm font-semibold text-on-surface-variant">
          {docente.docente
            .split(' ')
            .slice(0, 2)
            .map(p => p[0])
            .join('')
            .toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-6 text-on-surface">{docente.docente}</span>
          <span className="mt-0.5 block text-sm leading-5 text-on-surface-variant">{docente.curso}</span>
        </span>
        {docente.enviada ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-success-container px-2.5 py-1 text-xs font-medium text-success">
            <CircleCheck size={14} strokeWidth={1.75} />
            Enviada
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-1 text-xs font-medium text-on-surface-variant">Pendiente</span>
        )}
        <ChevronDown
          size={18}
          strokeWidth={2}
          className={`shrink-0 text-on-surface-variant transition-transform duration-300 ${abierta ? 'rotate-180' : ''}`}
        />
      </button>

      {abierta && <FormularioResena docente={docente} onGuardada={onGuardada} />}
    </article>
  )
}

function FormularioResena({ docente, onGuardada }: { docente: DocenteParaResenar; onGuardada: () => void }) {
  const previa = docente.resena
  const [puntajes, setPuntajes] = useState<Partial<PuntajesResena>>(() =>
    previa ? Object.fromEntries(CRITERIOS_RESENA.map(c => [c.clave, previa[c.clave]])) : {}
  )
  const [fortalezas, setFortalezas] = useState(previa?.fortalezas ?? '')
  const [mejoras, setMejoras] = useState(previa?.mejoras ?? '')
  const [comentario, setComentario] = useState(previa?.comentario ?? '')
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  const faltan = CRITERIOS_RESENA.filter(c => !puntajes[c.clave]).length

  async function enviar() {
    if (faltan > 0 || guardando) return
    setGuardando(true)
    setFallo(null)
    try {
      await api.guardarResena({
        asignacionId: docente.asignacionId,
        ...(puntajes as PuntajesResena),
        fortalezas: fortalezas.trim() || undefined,
        mejoras: mejoras.trim() || undefined,
        comentario: comentario.trim() || undefined,
      })
      onGuardada()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        void enviar()
      }}
      className="flex flex-col gap-6 border-t border-outline-variant p-5"
    >
      <fieldset className="flex flex-col divide-y divide-outline-variant">
        <legend className="sr-only">Califica del 1 al 10</legend>
        {CRITERIOS_RESENA.map(criterio => (
          <Escala
            key={criterio.clave}
            nombre={`${docente.asignacionId}-${criterio.clave}`}
            pregunta={criterio.pregunta}
            valor={puntajes[criterio.clave]}
            onCambio={valor => setPuntajes(prev => ({ ...prev, [criterio.clave as CriterioResena]: valor }))}
          />
        ))}
      </fieldset>

      <section className="flex flex-col gap-5 border-t border-outline-variant pt-5">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-on-surface">Comentarios</h3>
          <span className="text-xs text-on-surface-variant">Opcional</span>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Campo etiqueta="¿Qué es lo que más valoras de su enseñanza?" valor={fortalezas} onCambio={setFortalezas} />
          <Campo etiqueta="¿Qué podría mejorar?" valor={mejoras} onCambio={setMejoras} />
        </div>
        <Campo etiqueta="¿Algo más que quieras decir?" valor={comentario} onCambio={setComentario} />
      </section>

      {fallo && (
        <p role="alert" className="rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">
          {fallo}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-variant pt-5">
        {faltan > 0 && (
          <p className="text-[13px] text-on-surface-variant">
            {faltan === 1 ? 'Falta calificar 1 aspecto' : `Faltan calificar ${faltan} aspectos`}
          </p>
        )}
        <button
          type="submit"
          disabled={faltan > 0 || guardando}
          className="flex h-10 items-center gap-2 rounded-[7px] bg-action px-5 text-sm font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          {guardando && <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />}
          {guardando ? 'Enviando…' : docente.enviada ? 'Guardar cambios' : 'Enviar reseña'}
        </button>
      </div>
    </form>
  )
}

/** Del 1 al 10, como botones: se elige con un toque o con las flechas. */
function Escala({
  nombre,
  pregunta,
  valor,
  onCambio,
}: {
  nombre: string
  pregunta: string
  valor: number | undefined
  onCambio: (valor: number) => void
}) {
  return (
    <div role="radiogroup" aria-label={pregunta} className="grid gap-3 py-5 first-of-type:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center lg:gap-8">
      <p className="text-sm font-medium text-on-surface">{pregunta}</p>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {ESCALA.map(n => {
            const elegido = valor === n
            return (
              <label
                key={n}
                className={`flex h-10 min-w-0 cursor-pointer items-center justify-center rounded-[7px] border text-sm font-medium tabular-nums transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                  elegido
                    ? 'border-primary bg-primary-container font-semibold text-primary'
                    : 'border-outline-variant bg-surface text-on-surface hover:border-primary hover:bg-surface-container'
                }`}
              >
                <input
                  type="radio"
                  name={nombre}
                  value={n}
                  checked={elegido}
                  onChange={() => onCambio(n)}
                  className="sr-only"
                />
                {n}
              </label>
            )
          })}
        </div>
        <div className="flex justify-between text-[11px] leading-4 text-on-surface-variant">
          <span>1 · Muy malo</span>
          <span>10 · Excelente</span>
        </div>
      </div>
    </div>
  )
}

function Campo({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (valor: string) => void }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium text-on-surface">{etiqueta}</span>
      <textarea
        value={valor}
        onChange={e => onCambio(e.target.value)}
        rows={3}
        maxLength={2000}
        className="resize-y rounded-[7px] border border-outline-variant bg-surface-container-low px-3 py-2 text-sm leading-6 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
      />
    </label>
  )
}
