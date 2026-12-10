/**
 * Alta y edición de material dentro de un bimestre.
 *
 * El tipo se elige con la píldora de arriba y cada uno abre los campos que le
 * tocan: la clase programa su publicación, las tareas piden requisitos e
 * intentos y la evaluación arma su cuestionario.
 *
 * Es el mismo formulario en el portal del docente y en el panel del colegio:
 * administración puede hacer sobre una actividad exactamente lo que puede
 * hacer quien la creó, y eso deja de depender de que alguien se acuerde de
 * replicar un campo nuevo en dos sitios.
 */
import { useRotuloPeriodo } from '../periodos'
import { api } from '../endpoints'
import { useConsulta } from '../consulta'
import type { GrupoTarea } from '../tipos'
import { EditorGrupos } from './EditorGrupos'
import { useState } from 'react'
import {
  ClipboardCheck,
  Circle,
  CircleCheck,
  ListChecks,
  Megaphone,
  Presentation,
  SquarePen,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { SelectorFecha } from '../SelectorFecha'
import {
  BotonLector,
  CabeceraLector,
  Campo,
  CamposArchivos,
  CLASE_CAMPO,
  CLASE_SELECTOR,
  Interruptor,
  SelectorProgramacion,
  SelectorTipo,
} from './piezas'
import { CuerpoMaterial } from './cuerpos'
import type {
  Actividad,
  ActividadTipo,
  ArchivoAdjunto,
  Bimestre,
  BloqueEditable,
  Contenido,
  ContenidoTipo,
  CursoAnuncio,
  Opcion,
  Pregunta,
  PreguntaTipo,
} from './tipos'
import { conHuecosDeTexto, esGuardable, esImagen, etiquetaFecha } from './util'

/* ── Formulario de material nuevo ────────────────────────────────────── */

export type TipoNuevo = 'Clase' | 'Tarea calificada' | 'Tarea no calificada' | 'Evaluación' | 'Anuncio'

const OPCIONES_TIPO: { id: TipoNuevo; rotulo: string; Icono: LucideIcon }[] = [
  { id: 'Clase', rotulo: 'Clase', Icono: Presentation },
  { id: 'Tarea calificada', rotulo: 'Tarea calificada', Icono: ClipboardCheck },
  {
    id: 'Tarea no calificada',
    rotulo: 'Tarea no calificada',
    Icono: SquarePen,
  },
  { id: 'Evaluación', rotulo: 'Evaluación', Icono: ListChecks },
  { id: 'Anuncio', rotulo: 'Anuncio', Icono: Megaphone },
]

/** Editando una actividad solo se ofrecen los tres tipos de actividad. */
const OPCIONES_ACTIVIDAD = OPCIONES_TIPO.filter(o => o.id !== 'Clase' && o.id !== 'Anuncio')

const TIPO_DESDE_ACTIVIDAD: Record<ActividadTipo, TipoNuevo> = {
  calificada: 'Tarea calificada',
  'no-calificada': 'Tarea no calificada',
  evaluacion: 'Evaluación',
}

const TIPOS_PREGUNTA: { id: PreguntaTipo; rotulo: string }[] = [
  { id: 'marcar', rotulo: 'Marcar la correcta' },
  { id: 'escribir', rotulo: 'Escribir' },
  { id: 'adjuntar', rotulo: 'Adjuntar archivo' },
]

/** Lo más que puede valer una evaluación: la nota va sobre veinte. */
const PUNTAJE_TOPE = 20

/** Largo del texto del enunciado; el mismo tope que valida el servidor. */
const ENUNCIADO_MAXIMO = 2000

/** Toda pregunta de opción múltiple arranca con dos alternativas vacías. */
const opcionesIniciales = (): Opcion[] => [
  { id: `o${Date.now()}a`, texto: '' },
  { id: `o${Date.now()}b`, texto: '' },
]

/** Lo que produce el formulario: un material o una actividad del bimestre. */
export type MaterialNuevo =
  | { clase: 'contenido'; contenido: Contenido }
  | { clase: 'actividad'; actividad: Actividad }
  | { clase: 'anuncio'; anuncio: CursoAnuncio }

/**
 * Alta de material dentro de un bimestre, en el mismo panel derecho. El tipo
 * se elige con la píldora de arriba y cada uno abre los campos que le tocan:
 * la clase programa su publicación, las tareas piden requisitos e intentos y
 * la evaluación arma su cuestionario.
 */
export function FormularioMaterial({
  bimestre,
  asignacionId,
  actividad,
  anuncio,
  tipoInicial = 'Clase',
  onEnviar,
  onCancelar,
  onEliminar,
  guardando,
  fallo,
  guardado = null,
}: {
  bimestre: Bimestre
  asignacionId?: string
  /** Si viene alguno, el formulario edita esa pieza en vez de crear una nueva. */
  actividad?: Actividad
  anuncio?: CursoAnuncio
  /** Con qué tipo se abre el alta, según desde dónde se la haya pedido. */
  tipoInicial?: TipoNuevo
  onEnviar: (resultado: MaterialNuevo) => void
  onCancelar: () => void
  onEliminar?: () => void
  guardando: boolean
  /** Qué salió mal al guardar; nulo si no hubo nada. */
  fallo: string | null
  /**
   * La confirmación del último guardado —«Cambios guardados · 20:41»—. Sin
   * ella, editar y guardar dejaba el formulario igual que antes y parecía que
   * no había pasado nada.
   */
  guardado?: string | null
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular
  const editando = Boolean(actividad || anuncio)

  const [tipo, setTipo] = useState<TipoNuevo>(
    actividad ? TIPO_DESDE_ACTIVIDAD[actividad.tipo] : anuncio ? 'Anuncio' : tipoInicial
  )

  /* Comunes a los cuatro tipos */
  const [titulo, setTitulo] = useState(actividad?.titulo ?? anuncio?.titulo ?? '')
  const [contenido, setContenido] = useState(
    actividad?.indicaciones ??
      anuncio?.mensaje ??
      anuncio?.cuerpo
        .filter((bloque): bloque is Extract<BloqueEditable, { tipo: 'texto' }> => bloque.tipo === 'texto')
        .map(bloque => bloque.texto)
        .join('\n\n') ??
      ''
  )
  const [archivos, setArchivos] = useState<ArchivoAdjunto[]>(
    actividad?.archivos ??
      anuncio?.archivos ??
      anuncio?.cuerpo.flatMap(bloque =>
        bloque.tipo === 'archivo' || bloque.tipo === 'imagen'
          ? [{ id: bloque.clave, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso }]
          : []
      ) ??
      []
  )
  const [publicado, setPublicado] = useState(
    actividad?.publicado ?? anuncio?.visible ?? tipoInicial === 'Anuncio'
  )

  /* Clase: el cuerpo real de la lección nueva, aparte de `contenido`/
     `archivos` —eso sigue siendo de Tarea y Evaluación—. Nace como Clase
     libre, con un renglón vacío para empezar a escribir. */
  const [claseTipo, setClaseTipo] = useState<ContenidoTipo>('clase')
  const [claseBloques, setClaseBloques] = useState<BloqueEditable[]>(() => conHuecosDeTexto([]))
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')

  /* Tareas y evaluación */
  const [desde, setDesde] = useState(actividad?.desdeValor ?? '')
  const [hasta, setHasta] = useState(actividad?.hastaValor ?? '')
  const [intentos, setIntentos] = useState(String(actividad?.intentos ?? 1))
  const [grupal, setGrupal] = useState(actividad?.grupal ?? false)
  const [grupos, setGrupos] = useState<GrupoTarea[]>(actividad?.grupos ?? [])
  const [puntaje, setPuntaje] = useState(String(actividad?.puntajeMaximo ?? 20))
  const [requisitos, setRequisitos] = useState<string[]>(
    actividad?.entregables.length ? actividad.entregables : ['']
  )

  /* Evaluación */
  const [tiempoLimite, setTiempoLimite] = useState(String(actividad?.tiempoLimite ?? 60))
  const [preguntas, setPreguntas] = useState<Pregunta[]>(actividad?.preguntas ?? [])

  const esClase = tipo === 'Clase'
  const esAnuncio = tipo === 'Anuncio'
  const esEvaluacion = tipo === 'Evaluación'
  const alumnosGrupos = useConsulta(
    senal => asignacionId && grupal && !esEvaluacion ? api.alumnosParaGrupos(asignacionId, senal) : Promise.resolve([]),
    [asignacionId, grupal, esEvaluacion],
    { temas: ['matricula'] },
  )
  const alumnos = alumnosGrupos.datos ?? []
  const asignados = grupos.flatMap(g => g.alumnoIds)
  const gruposValidos = !grupal || esEvaluacion || (Boolean(asignacionId) && !alumnosGrupos.cargando && !alumnosGrupos.error &&
    alumnos.length > 0 && grupos.length > 0 && asignados.length === alumnos.length && new Set(asignados).size === alumnos.length &&
    grupos.every(g => g.nombre.trim() && g.alumnoIds.length && g.alumnoIds.includes(g.liderAlumnoId)))
  const esCalificada = tipo === 'Tarea calificada'
  const sinTitulo = !titulo.trim()
  /* Un adjunto sin identificador del almacén es una subida en curso: guardar
     ahora lo dejaría fuera sin avisar. */
  const subiendoArchivos =
    archivos.some(a => !a.archivoId) || claseBloques.some(b => 'subiendo' in b && b.subiendo)

  const cambiarRequisito = (i: number, valor: string) =>
    setRequisitos(prev => prev.map((r, k) => (k === i ? valor : r)))

  const cambiarPregunta = (id: string, parche: Partial<Pregunta>) =>
    setPreguntas(prev => prev.map(p => (p.id === id ? { ...p, ...parche } : p)))

  /**
   * Cambiar de tipo reacomoda la pregunta: marcar necesita alternativas;
   * escribir y adjuntar las sueltan y ganan el espacio para material en el
   * enunciado. Los puntos se conservan: los tres tipos valen algo, aunque
   * solo los de marcar se califiquen solos.
   */
  const cambiarTipoPregunta = (id: string, nuevo: PreguntaTipo) =>
    setPreguntas(prev =>
      prev.map(p => {
        if (p.id !== id) return p
        return nuevo === 'marcar'
          ? {
              ...p,
              tipo: nuevo,
              opciones: p.opciones ?? opcionesIniciales(),
              puntos: p.puntos ?? 1,
              adjuntos: undefined,
              detalle: undefined,
            }
          : {
              ...p,
              tipo: nuevo,
              opciones: undefined,
              correctaId: undefined,
              puntos: p.puntos ?? 1,
              adjuntos: p.adjuntos ?? [],
              detalle: p.detalle ?? '',
            }
      })
    )

  const cambiarOpcion = (preguntaId: string, opcionId: string, texto: string) =>
    setPreguntas(prev =>
      prev.map(p =>
        p.id === preguntaId
          ? {
              ...p,
              opciones: p.opciones?.map(o => (o.id === opcionId ? { ...o, texto } : o)),
            }
          : p
      )
    )

  const agregarOpcion = (preguntaId: string) =>
    setPreguntas(prev =>
      prev.map(p =>
        p.id === preguntaId
          ? {
              ...p,
              opciones: [...(p.opciones ?? []), { id: `o${Date.now()}`, texto: '' }],
            }
          : p
      )
    )

  const quitarOpcion = (preguntaId: string, opcionId: string) =>
    setPreguntas(prev =>
      prev.map(p =>
        p.id === preguntaId
          ? {
              ...p,
              opciones: p.opciones?.filter(o => o.id !== opcionId),
              correctaId: p.correctaId === opcionId ? undefined : p.correctaId,
            }
          : p
      )
    )

  const agregarPregunta = () =>
    setPreguntas(prev => [
      ...prev,
      {
        id: `p${Date.now()}`,
        enunciado: '',
        tipo: 'marcar',
        opciones: opcionesIniciales(),
        puntos: 1,
      },
    ])

  /**
   * El puntaje de la evaluación es la suma de lo que vale cada pregunta. Se
   * cuenta aparte lo de marcar, que es lo único que se califica solo.
   */
  const puntajeEvaluacion = preguntas.reduce((total, p) => total + (p.puntos ?? 0), 0)
  const puntajeAutomatico = preguntas
    .filter(p => p.tipo === 'marcar')
    .reduce((total, p) => total + (p.puntos ?? 0), 0)
  /* La nota va sobre veinte y el servidor rechaza una evaluación que valga
     más: mejor avisarlo acá que con un error al guardar. */
  const puntajeExcedido = esEvaluacion && puntajeEvaluacion > PUNTAJE_TOPE

  const enviar = () => {
    const base = titulo.trim()
    if (!base || !gruposValidos) return

    if (esAnuncio) {
      onEnviar({
        clase: 'anuncio',
        anuncio: {
          id: anuncio?.id ?? `an${Date.now()}`,
          titulo: base,
          fecha: anuncio?.fecha ?? 'Recién publicado',
          cuerpo: [
            ...contenido
              .split('\n')
              .map(l => l.trim())
              .filter(Boolean)
              .map(texto => ({ clave: `texto-${Date.now()}-${texto}`, tipo: 'texto' as const, texto })),
            ...archivos.flatMap(archivo =>
              archivo.archivoId
                ? [{
                    clave: archivo.id,
                    tipo: esImagen(archivo.nombre) ? ('imagen' as const) : ('archivo' as const),
                    archivoId: archivo.archivoId,
                    nombre: archivo.nombre,
                    peso: archivo.peso,
                  }]
                : []
            ),
          ],
          /* Se conserva aparte hasta el último paso del guardado. `cuerpo`
             queda como representación de lectura; estos dos campos son la
             fuente del formulario, incluso al editar un anuncio existente. */
          mensaje: contenido,
          archivos,
          leido: anuncio?.leido ?? false,
          visible: publicado,
        },
      })
      return
    }

    if (esClase) {
      onEnviar({
        clase: 'contenido',
        contenido: {
          id: `c${Date.now()}`,
          titulo: base,
          tipo: claseTipo,
          publicado,
          bloques: claseBloques.filter(esGuardable),
          programado: fecha ? `${fecha}${hora ? ` ${hora}` : ''}` : undefined,
        },
      })
      return
    }

    const tipoActividad: ActividadTipo = esEvaluacion
      ? 'evaluacion'
      : esCalificada
        ? 'calificada'
        : 'no-calificada'

    onEnviar({
      clase: 'actividad',
      actividad: {
        id: actividad?.id ?? `a${Date.now()}`,
        titulo: base,
        resumen: contenido.trim(),
        tipo: tipoActividad,
        publicado,
        desde: etiquetaFecha(desde, 'Sin fecha de apertura'),
        hasta: etiquetaFecha(hasta, 'Sin fecha de cierre'),
        desdeValor: desde,
        hastaValor: hasta,
        entregados: actividad?.entregados ?? 0,
        total: actividad?.total ?? 25,
        archivos: esEvaluacion ? undefined : archivos,
        puntajeMaximo: esEvaluacion ? puntajeEvaluacion : esCalificada ? Number(puntaje) || 0 : 0,
        grupal: esEvaluacion ? false : grupal,
        grupos: esEvaluacion || !grupal ? [] : grupos,
        intentos: Number(intentos) || 1,
        criterioNota: esCalificada || esEvaluacion ? 'La más reciente' : 'No aplica',
        indicaciones: contenido.trim(),
        entregables: esEvaluacion ? [] : requisitos.map(r => r.trim()).filter(Boolean),
        tiempoLimite: esEvaluacion ? Number(tiempoLimite) || undefined : undefined,
        preguntas: esEvaluacion ? preguntas.filter(p => p.enunciado.trim()) : undefined,
      },
    })
  }

  return (
    <article className="flex flex-col gap-5 p-5">
      <CabeceraLector
        estado={publicado ? 'Publicado' : 'Borrador'}
        publicado={publicado}
        onAlternar={() => setPublicado(v => !v)}
      >
        {editando && onEliminar && (
          <button
            type="button"
            onClick={onEliminar}
            disabled={guardando}
            className="flex h-9 items-center justify-center gap-2 rounded-[7px] border border-error/40 px-4 text-sm font-semibold text-error outline-none transition-colors hover:bg-error-container focus-visible:ring-2 focus-visible:ring-error disabled:opacity-50"
          >
            <Trash2 size={16} /> Eliminar
          </button>
        )}
        <BotonLector onClick={onCancelar}>Cancelar</BotonLector>
        <BotonLector
          onClick={enviar}
          principal
          deshabilitado={sinTitulo || guardando || subiendoArchivos || puntajeExcedido || !gruposValidos}
        >
          {guardando
            ? 'Guardando…'
            : editando
              ? 'Guardar cambios'
              : esAnuncio
                ? 'Publicar anuncio'
                : 'Añadir material'}
        </BotonLector>
      </CabeceraLector>

      {subiendoArchivos && (
        <p className="text-xs font-medium leading-4 text-on-surface-variant">
          Esperá a que termine la subida para guardar.
        </p>
      )}

      {fallo && (
        <p className="rounded-2xl border border-error/30 bg-error-container p-3 text-[13px] font-medium leading-5 text-on-error-container">
          {fallo}
        </p>
      )}

      {guardado && !fallo && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-[7px] bg-success-container px-3 py-2.5 text-[13px] font-medium leading-5 text-on-success-container"
        >
          <CircleCheck size={16} strokeWidth={2} className="shrink-0" />
          {guardado}
        </p>
      )}

      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold leading-8 text-on-surface">
          {editando
            ? titulo || (anuncio ? 'Editar anuncio' : 'Editar actividad')
            : esAnuncio
              ? 'Nuevo anuncio'
              : 'Nuevo material'}
        </h2>
        <p className="text-[13px] font-medium leading-5 text-on-surface-variant">
          {rotuloPeriodo} {bimestre.numero} — {bimestre.titulo}
        </p>
      </div>

      {!anuncio && (
        <Campo etiqueta="Tipo de material">
          <SelectorTipo
            opciones={actividad ? OPCIONES_ACTIVIDAD : OPCIONES_TIPO}
            valor={tipo}
            onCambio={setTipo}
          />
        </Campo>
      )}

      <Campo etiqueta={esAnuncio ? 'Título del anuncio' : 'Título'} htmlFor="nuevo-titulo">
        <input
          id="nuevo-titulo"
          type="text"
          value={titulo}
          onChange={e => setTitulo(e.target.value)}
          placeholder={esClase ? `Ej: Presentación del ${rotuloPeriodo.toLowerCase()}` : 'Ej: Ecuaciones de primer grado'}
          className={CLASE_CAMPO}
        />
      </Campo>

      {esClase ? (
        <CuerpoMaterial
          tipo={claseTipo}
          bloques={claseBloques}
          onCambiarTipo={setClaseTipo}
          onCambiarBloques={setClaseBloques}
        />
      ) : (
        <>
          <Campo etiqueta={esAnuncio ? 'Mensaje' : 'Indicaciones'} htmlFor="nuevo-contenido">
            <textarea
              id="nuevo-contenido"
              rows={4}
              value={contenido}
              onChange={e => setContenido(e.target.value)}
              placeholder={
                esAnuncio
                  ? 'Escribí el anuncio. Cada línea es un párrafo.'
                  : 'Qué tienen que hacer y cómo se evalúa…'
              }
              className={`${CLASE_CAMPO} resize-none leading-6`}
            />
          </Campo>

          {!esEvaluacion && (
            <CamposArchivos archivos={archivos} onCambio={setArchivos} />
          )}
        </>
      )}

      {/* ── Solo la clase ── */}
      {esClase && (
        <Campo etiqueta="Programar subida">
          <SelectorProgramacion
            fecha={fecha}
            hora={hora}
            onFecha={setFecha}
            onHora={setHora}
          />
          <p className="text-xs font-normal leading-4 text-on-surface-variant">
            Si lo dejás vacío, la clase se publica en cuanto la marques como visible.
          </p>
        </Campo>
      )}

      {/* ── Tareas y evaluación ── */}
      {!esClase && !esAnuncio && (
        <>
          <Campo etiqueta="Disponibilidad">
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[200px] flex-1">
                <SelectorFecha
                  modo="fechaHora"
                  valor={desde}
                  onCambio={setDesde}
                  etiqueta="Abre"
                  placeholder="Abre"
                  className={CLASE_SELECTOR}
                />
              </div>
              <div className="min-w-[200px] flex-1">
                <SelectorFecha
                  modo="fechaHora"
                  valor={hasta}
                  onCambio={setHasta}
                  etiqueta="Cierra"
                  placeholder="Cierra"
                  min={desde}
                  className={CLASE_SELECTOR}
                />
              </div>
            </div>
          </Campo>

          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Intentos" htmlFor="nuevo-intentos">
              <input
                id="nuevo-intentos"
                type="number"
                min={1}
                max={10}
                value={intentos}
                onChange={e => setIntentos(e.target.value)}
                className={CLASE_CAMPO}
              />
            </Campo>

            {esCalificada && (
              <Campo etiqueta="Puntaje máximo" htmlFor="nuevo-puntaje">
                <input
                  id="nuevo-puntaje"
                  type="number"
                  min={0}
                  value={puntaje}
                  onChange={e => setPuntaje(e.target.value)}
                  className={CLASE_CAMPO}
                />
              </Campo>
            )}

            {esEvaluacion && (
              <Campo etiqueta="Tiempo límite (min)" htmlFor="nuevo-tiempo">
                <input
                  id="nuevo-tiempo"
                  type="number"
                  min={1}
                  value={tiempoLimite}
                  onChange={e => setTiempoLimite(e.target.value)}
                  className={CLASE_CAMPO}
                />
              </Campo>
            )}
          </div>

          {!esEvaluacion && (
            <>
              <Campo etiqueta="Criterios de evaluación">
                <div className="flex flex-col gap-2">
                  {requisitos.map((r, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={r}
                        onChange={e => cambiarRequisito(i, e.target.value)}
                        placeholder={`Criterio ${i + 1}`}
                        className={CLASE_CAMPO}
                      />
                      <button
                        type="button"
                        onClick={() => setRequisitos(prev => prev.filter((_, k) => k !== i))}
                        aria-label={`Quitar criterio ${i + 1}`}
                        disabled={requisitos.length === 1}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={16} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setRequisitos(prev => [...prev, ''])}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-outline-variant px-4 text-sm font-semibold leading-5 text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Añadir criterio
                </button>
              </Campo>

              <Campo etiqueta="Modalidad">
                <Interruptor activo={grupal} onCambio={() => setGrupal(v => !v)}>
                  Se entrega en grupo
                </Interruptor>
              </Campo>
              {grupal && <Campo etiqueta="Equipos de la tarea">
                {alumnosGrupos.error ? <p className="text-sm text-error">No se pudo cargar la lista de alumnos.</p> :
                  alumnosGrupos.cargando ? <p className="text-sm text-on-surface-variant">Cargando alumnos…</p> :
                    <EditorGrupos alumnos={alumnos} grupos={grupos} onCambio={setGrupos} />}
              </Campo>}
            </>
          )}
        </>
      )}

      {/* ── Solo la evaluación ── */}
      {esEvaluacion && (
        <Campo etiqueta="Preguntas">
          <div className="flex flex-col gap-3">
            {preguntas.length === 0 && (
              <p className="text-xs font-normal leading-4 text-on-surface-variant">
                Todavía no agregaste preguntas.
              </p>
            )}

            {preguntas.map((pregunta, i) => (
              <div
                key={pregunta.id}
                className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                    Pregunta {i + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreguntas(prev => prev.filter(p => p.id !== pregunta.id))}
                    aria-label={`Quitar pregunta ${i + 1}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Trash2 size={14} strokeWidth={1.75} />
                  </button>
                </div>

                <input
                  type="text"
                  value={pregunta.enunciado}
                  onChange={e => cambiarPregunta(pregunta.id, { enunciado: e.target.value })}
                  placeholder={
                    pregunta.tipo === 'marcar' ? 'Enunciado de la pregunta' : 'Título de la pregunta'
                  }
                  aria-label={`Título de la pregunta ${i + 1}`}
                  className={`${CLASE_CAMPO} bg-surface`}
                />

                {/* Cómo responde el alumno */}
                <div className="flex flex-wrap items-center gap-2">
                  {TIPOS_PREGUNTA.map(({ id, rotulo }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => cambiarTipoPregunta(pregunta.id, id)}
                      aria-pressed={pregunta.tipo === id}
                      className={`flex h-8 items-center rounded-[7px] border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                        pregunta.tipo === id
                          ? 'border-primary bg-primary-container text-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>

                {pregunta.tipo === 'marcar' ? (
                  <>
                    {/* Alternativas: el glifo verde señala cuál es la correcta */}
                    <div className="flex flex-col gap-2">
                      {(pregunta.opciones ?? []).map((opcion, k) => {
                        const correcta = opcion.id === pregunta.correctaId
                        return (
                          <div key={opcion.id} className="flex items-center gap-2">
                            <button
                              type="button"
                              role="radio"
                              aria-checked={correcta}
                              onClick={() =>
                                cambiarPregunta(pregunta.id, {
                                  correctaId: opcion.id,
                                })
                              }
                              title="Marcar como la correcta"
                              aria-label={`Marcar la opción ${k + 1} como correcta`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              {correcta ? (
                                <CircleCheck size={18} strokeWidth={2} className="text-success" />
                              ) : (
                                <Circle
                                  size={18}
                                  strokeWidth={2}
                                  className="text-on-surface-variant"
                                />
                              )}
                            </button>

                            <input
                              type="text"
                              value={opcion.texto}
                              onChange={e => cambiarOpcion(pregunta.id, opcion.id, e.target.value)}
                              placeholder={`Opción ${k + 1}`}
                              className={`${CLASE_CAMPO} bg-surface`}
                            />

                            <button
                              type="button"
                              onClick={() => quitarOpcion(pregunta.id, opcion.id)}
                              disabled={(pregunta.opciones?.length ?? 0) <= 2}
                              aria-label={`Quitar la opción ${k + 1}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 size={16} strokeWidth={1.75} />
                            </button>
                          </div>
                        )
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => agregarOpcion(pregunta.id)}
                        className="flex h-8 items-center gap-1.5 rounded-[7px] border border-dashed border-outline-variant px-3 text-xs font-semibold text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Añadir opción
                      </button>

                      <CampoPuntos
                        pregunta={pregunta}
                        onCambio={puntos => cambiarPregunta(pregunta.id, { puntos })}
                      />
                    </div>

                    <p className="text-xs font-normal leading-4 text-on-surface-variant">
                      Se califica sola al enviarse: si acierta, suma sus puntos.
                    </p>

                    {!pregunta.correctaId && (
                      <p className="text-xs font-normal leading-4 text-warning">
                        Marcá cuál es la alternativa correcta.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    {/* Escribir y adjuntar: bajo el título, el texto del
                        enunciado; y además puede llevar material. */}
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-semibold leading-5 text-on-surface">
                        Enunciado
                      </span>
                      <textarea
                        value={pregunta.detalle ?? ''}
                        onChange={e => cambiarPregunta(pregunta.id, { detalle: e.target.value })}
                        rows={4}
                        maxLength={ENUNCIADO_MAXIMO}
                        placeholder="El contexto, los datos o las indicaciones para responder."
                        className="w-full resize-y rounded-[10px] border border-outline-variant bg-surface px-3 py-2.5 text-sm leading-6 text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
                      />
                    </label>

                    <CamposArchivos
                      archivos={pregunta.adjuntos ?? []}
                      onCambio={adjuntos => cambiarPregunta(pregunta.id, { adjuntos })}
                      etiqueta="Material del enunciado"
                      accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
                      textoVacio="Adjuntar imagen o archivo al enunciado"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 text-xs font-normal leading-4 text-on-surface-variant">
                        Se califica a mano: estos puntos los asignás al corregir y no entran en
                        la calificación automática.
                      </p>
                      <CampoPuntos
                        pregunta={pregunta}
                        onCambio={puntos => cambiarPregunta(pregunta.id, { puntos })}
                      />
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={agregarPregunta}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-outline-variant px-4 text-sm font-semibold leading-5 text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            Añadir pregunta
          </button>

          {preguntas.length > 0 && (
            <p className="text-xs font-normal leading-4 text-on-surface-variant">
              Puntaje total:{' '}
              <span className="font-bold text-on-surface">{puntajeEvaluacion}</span> ·{' '}
              {puntajeAutomatico} de marcar, que se califican solos, y{' '}
              {puntajeEvaluacion - puntajeAutomatico} de escribir y adjuntar, que se califican a
              mano.
            </p>
          )}

          {puntajeExcedido && (
            <p className="text-xs font-medium leading-4 text-error">
              Las preguntas suman {puntajeEvaluacion} puntos y la evaluación puede valer hasta{' '}
              {PUNTAJE_TOPE}. Bajá algunos puntos para poder guardarla.
            </p>
          )}
        </Campo>
      )}
    </article>
  )
}

/**
 * Cuánto vale una pregunta. Es el mismo campo en los tres tipos: lo que
 * cambia es quién pone esos puntos al corregir, y eso lo cuenta el texto de
 * al lado, no el campo.
 */
function CampoPuntos({
  pregunta,
  onCambio,
}: {
  pregunta: Pregunta
  onCambio: (puntos: number | null) => void
}) {
  return (
    <span className="ml-auto flex items-center gap-2">
      <label
        htmlFor={`puntos-${pregunta.id}`}
        className="text-xs font-semibold text-on-surface-variant"
      >
        Puntos
      </label>
      <input
        id={`puntos-${pregunta.id}`}
        type="number"
        min={0}
        value={pregunta.puntos ?? ''}
        onChange={e => onCambio(e.target.value === '' ? null : Number(e.target.value))}
        className="h-8 w-20 rounded-[7px] border border-outline-variant bg-surface px-3 text-xs font-semibold text-on-surface outline-none transition-colors focus:border-primary"
      />
    </span>
  )
}
