import { useRef, useState, type Ref } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Clock3, LoaderCircle, Lock, ShieldCheck } from 'lucide-react'
import {
  api,
  CRITERIOS_RESENA,
  EstadoCarga,
  mensajeAmable,
  useConsulta,
  type CriterioResena,
  type DocenteParaResenar,
  type PuntajesResena,
} from '@kooaly/api'
import TopNavBar from '../../components/layout/TopNavBar'
import './encuestas.css'

/* ────────────────────────────────────────────────────────────
   Encuestas: la evaluación docente de fin de año.

   Con el lenguaje del horario —grises suaves y pasteles poco
   intensos—: a la izquierda una tarjeta gris por curso con su
   docente, en azul pastel la que se está respondiendo; a la derecha,
   su encuesta. Siete aspectos del 1 al 10 y tres campos para decir
   con sus palabras lo que valora y lo que cambiaría. Se puede
   corregir mientras la encuesta siga abierta. Es anónima: el colegio
   ve el curso, no quién la escribió, y el docente no la ve.
   ──────────────────────────────────────────────────────────── */

const ESCALA = Array.from({ length: 10 }, (_, i) => i + 1)

/** «31 dic.»: el cierre se lee de un vistazo, sin el año. */
const diaCorto = (iso: string) =>
  new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })

export default function EvaluarDocentesPage() {
  const estado = useConsulta(senal => api.estadoEncuesta(senal), [], { temas: ['resenas'] })
  const docentes = useConsulta(senal => api.docentesParaResenar(senal), [], {
    temas: ['resenas', 'programacion', 'matricula'],
  })
  const lista = docentes.datos ?? []
  const enviadas = lista.filter(d => d.enviada).length
  const [elegido, setElegido] = useState<string | null>(null)
  /* Sin elección, el primero que falta: es por donde se empieza. Con todo
     enviado, el primero, para poder corregirlo. */
  const actual =
    lista.find(d => d.asignacionId === elegido) ?? lista.find(d => !d.enviada) ?? lista[0] ?? null
  const panel = useRef<HTMLElement>(null)

  const abierta = estado.datos?.abierta ?? false
  const cerrada = estado.datos !== undefined && !abierta
  const cargando = (estado.cargando || docentes.cargando) && lista.length === 0

  /** En una columna, la encuesta queda debajo de la lista: se baja hasta ella. */
  function elegir(asignacionId: string) {
    setElegido(asignacionId)
    if (window.matchMedia?.('(min-width: 1024px)').matches === false) {
      requestAnimationFrame(() => panel.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {(docentes.error || estado.error) && (
            <div className="px-6 pt-6">
              <EstadoCarga
                cargando={false}
                error={docentes.error ?? estado.error}
                recargar={() => { docentes.recargar(); estado.recargar() }}
                que="las encuestas"
              />
            </div>
          )}

          <section className="encuestas" aria-label="Encuestas">
            <div className="encuestas-encabezado">
              <h1>Encuestas</h1>
              <p>
                {cargando
                  ? 'Cargando tus encuestas…'
                  : cerrada || lista.length === 0
                    ? 'Evaluación docente de fin de año'
                    : `Evaluación docente · ${lista.length} ${lista.length === 1 ? 'docente' : 'docentes'}`}
              </p>
              {!cerrada && lista.length > 0 && (
                <div className="encuestas-leyenda" aria-label="Estado de cada encuesta">
                  <span><i className="encuestas-punto-pendiente" aria-hidden />Pendiente</span>
                  <span><i className="encuestas-punto-enviada" aria-hidden />Enviada</span>
                </div>
              )}
            </div>

            <div className="encuestas-barra">
              {!cerrada && lista.length > 0 ? (
                <div className="encuestas-avance">
                  <div
                    role="progressbar"
                    aria-label="Encuestas completadas"
                    aria-valuemin={0}
                    aria-valuemax={lista.length}
                    aria-valuenow={enviadas}
                    className="encuestas-segmentos"
                  >
                    {lista.map((d, i) => (
                      <span key={d.asignacionId} data-lleno={i < enviadas ? '' : undefined} />
                    ))}
                  </div>
                  <span>
                    <strong>{enviadas} de {lista.length}</strong> {lista.length === 1 ? 'completada' : 'completadas'}
                  </span>
                </div>
              ) : (
                <span />
              )}
              <aside className="encuestas-notas" aria-label="Sobre la encuesta">
                <span><ShieldCheck size={14} aria-hidden />Anónima: el colegio no ve tu nombre y tus docentes no la ven</span>
                {abierta && estado.datos?.cierraEn && (
                  <span><Clock3 size={14} aria-hidden />Cierra el {diaCorto(estado.datos.cierraEn)}</span>
                )}
              </aside>
            </div>

            {cerrada ? (
              <div className="encuestas-vacia">
                <Lock size={24} strokeWidth={1.75} aria-hidden />
                <h2>La encuesta no está abierta</h2>
                <p>Se abre al cierre del último periodo del año. Te avisaremos en el menú cuando puedas responderla.</p>
                <Link to="/home">Volver a mis cursos</Link>
              </div>
            ) : cargando ? (
              <div className="encuestas-cuerpo" aria-busy>
                <div className="encuestas-lista">
                  {[0, 1, 2].map(i => <span key={i} className="encuestas-esqueleto h-[86px]" />)}
                </div>
                <span className="encuestas-esqueleto h-[420px]" />
              </div>
            ) : lista.length === 0 || !actual ? (
              <div className="encuestas-vacia">
                <ClipboardList size={24} strokeWidth={1.75} aria-hidden />
                <h2>No hay encuestas disponibles</h2>
                <p>Cuando tengas cursos con docente asignado, sus encuestas aparecerán aquí.</p>
              </div>
            ) : (
              <div className="encuestas-cuerpo">
                <ul className="encuestas-lista" aria-label="Tus docentes">
                  {lista.map(docente => (
                    <li key={docente.asignacionId}>
                      <TarjetaDocente
                        docente={docente}
                        elegida={docente.asignacionId === actual.asignacionId}
                        onElegir={() => elegir(docente.asignacionId)}
                      />
                    </li>
                  ))}
                </ul>

                <FormularioResena
                  key={actual.asignacionId}
                  ref={panel}
                  docente={actual}
                  onGuardada={() => {
                    docentes.recargar()
                    estado.recargar()
                    /* Se pasa al siguiente que falta; si no queda ninguno, se
                       queda en este, ya marcado como enviado. */
                    const siguiente = lista.find(d => !d.enviada && d.asignacionId !== actual.asignacionId)
                    if (siguiente) elegir(siguiente.asignacionId)
                    else setElegido(actual.asignacionId)
                  }}
                />
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  )
}

/** Una tarjeta gris por docente; la elegida, en azul pastel. El punto de la etiqueta dice si falta o ya se envió. */
function TarjetaDocente({
  docente,
  elegida,
  onElegir,
}: {
  docente: DocenteParaResenar
  elegida: boolean
  onElegir: () => void
}) {
  return (
    <button
      type="button"
      onClick={onElegir}
      aria-current={elegida ? 'true' : undefined}
      className="encuestas-docente"
    >
      <span className="encuestas-docente-curso">{docente.curso}</span>
      <span className="encuestas-docente-nombre">{docente.docente}</span>
      <span className={`encuestas-tag ${docente.enviada ? 'encuestas-tag--enviada' : 'encuestas-tag--pendiente'}`}>
        <i aria-hidden />
        {docente.enviada ? 'Enviada' : 'Pendiente'}
      </span>
    </button>
  )
}

function FormularioResena({
  ref,
  docente,
  onGuardada,
}: {
  ref: Ref<HTMLElement>
  docente: DocenteParaResenar
  onGuardada: () => void
}) {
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
  const respondidos = CRITERIOS_RESENA.length - faltan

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
    <section ref={ref} className="encuestas-panel" aria-label={`Encuesta de ${docente.docente}`}>
      <h2 className="encuestas-panel-titulo">
        <span>
          {docente.curso} <span>· {docente.docente}</span>
        </span>
        <span className="encuestas-panel-estado">
          {docente.enviada && previa ? (
            <><i aria-hidden />Enviada el {diaCorto(previa.actualizadaEn)}</>
          ) : (
            `${respondidos} de ${CRITERIOS_RESENA.length} aspectos`
          )}
        </span>
      </h2>

      <form
        onSubmit={e => {
          e.preventDefault()
          void enviar()
        }}
      >
        <fieldset className="encuestas-criterios">
          <legend className="sr-only">Califica del 1 al 10</legend>
          {CRITERIOS_RESENA.map(criterio => (
            <Escala
              key={criterio.clave}
              nombre={`${docente.asignacionId}-${criterio.clave}`}
              titulo={criterio.titulo}
              pregunta={criterio.pregunta}
              valor={puntajes[criterio.clave]}
              onCambio={valor => setPuntajes(prev => ({ ...prev, [criterio.clave as CriterioResena]: valor }))}
            />
          ))}
        </fieldset>

        <div className="encuestas-comentarios">
          <h3>Comentarios <small>Opcional</small></h3>
          <div className="encuestas-campos">
            <Campo etiqueta="¿Qué es lo que más valoras de su enseñanza?" valor={fortalezas} onCambio={setFortalezas} />
            <Campo etiqueta="¿Qué podría mejorar?" valor={mejoras} onCambio={setMejoras} />
            <Campo ancho etiqueta="¿Algo más que quieras decir?" valor={comentario} onCambio={setComentario} />
          </div>
        </div>

        <div className="encuestas-pie">
          {fallo && <p role="alert" className="encuestas-error">{fallo}</p>}
          {faltan > 0 && (
            <p className="encuestas-faltan">
              {faltan === 1 ? 'Falta calificar 1 aspecto' : `Faltan calificar ${faltan} aspectos`}
            </p>
          )}
          <button type="submit" disabled={faltan > 0 || guardando} className="encuestas-enviar">
            {guardando && <LoaderCircle size={15} strokeWidth={2} aria-hidden />}
            {guardando ? 'Enviando…' : docente.enviada ? 'Guardar cambios' : 'Enviar reseña'}
          </button>
        </div>
      </form>
    </section>
  )
}

/** Del 1 al 10, como botones: se elige con un toque o con las flechas. */
function Escala({
  nombre,
  titulo,
  pregunta,
  valor,
  onCambio,
}: {
  nombre: string
  titulo: string
  pregunta: string
  valor: number | undefined
  onCambio: (valor: number) => void
}) {
  return (
    <div role="radiogroup" aria-label={pregunta} className="encuestas-criterio">
      <p className="encuestas-pregunta">
        <small>{titulo}</small>
        {pregunta}
      </p>
      <div className="min-w-0">
        <div className="encuestas-escala">
          {ESCALA.map(n => (
            <label key={n} className="encuestas-opcion">
              <input
                type="radio"
                name={nombre}
                value={n}
                checked={valor === n}
                onChange={() => onCambio(n)}
                className="sr-only"
              />
              {n}
            </label>
          ))}
        </div>
        <div className="encuestas-extremos">
          <span>1 · Muy malo</span>
          <span>10 · Excelente</span>
        </div>
      </div>
    </div>
  )
}

function Campo({
  etiqueta,
  valor,
  onCambio,
  ancho = false,
}: {
  etiqueta: string
  valor: string
  onCambio: (valor: string) => void
  ancho?: boolean
}) {
  return (
    <label className={`encuestas-campo${ancho ? ' encuestas-campo--ancho' : ''}`}>
      <span>{etiqueta}</span>
      <textarea value={valor} onChange={e => onCambio(e.target.value)} rows={3} maxLength={2000} />
    </label>
  )
}
