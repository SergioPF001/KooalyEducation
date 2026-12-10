import { useMemo, useState, type ReactNode } from 'react'
import { ClipboardList } from 'lucide-react'
import {
  aCamposDeEvaluacion,
  agregarMaterialEn,
  aPlanDeBimestres,
  EditorContenido,
  ErrorApi,
  Esqueleto,
  EstadoCarga,
  FormularioMaterial,
  guardarActividadEn,
  guardarAnuncioEn,
  guardarContenidoEn,
  inferirTipoDeContenido,
  mensajeAmable,
  useContenidoDe,
  useCuestionarioDe,
  useMaterialCurso,
  useRefrescoVisible,
  type Bimestre,
  type ContenidoMaterial as Contenido,
  type TipoNuevo,
  useRotuloPeriodo
} from '@kooaly/api'
import CalificacionesActividad from '../aulas/CalificacionesActividad'
import ListaMaterial, { type PiezaSeleccionada } from '../aulas/ListaMaterial'

/* ────────────────────────────────────────────────────────────
   El material de una asignación —un curso en un aula— y la
   ficha para cambiarlo: la lista de lo publicado a la izquierda
   y, a la derecha, el mismo editor que usa el docente.

   Es la pieza que comparten Aulas y Cursos. Las dos pantallas
   editan lo mismo y solo cambia cómo se llega a la asignación:
   desde un aula se elige el curso, desde un curso se elige el
   aula. Esa elección son las pestañas, y llegan de afuera.

   Administración edita con el formulario del docente —viene de
   `@kooaly/api`—, así que puede tocar todo lo que él toca:
   título, consigna, ventana de entrega, puntaje, intentos,
   entregables, adjuntos, el cuestionario de una evaluación y las
   notas ya puestas. Lo que se guarda sale por el canal en vivo y
   el docente y los alumnos lo ven sin recargar.

   Quien lo usa le pone `key` con el id de la asignación: al
   cambiar de pestaña se empieza de cero, sin la ficha abierta de
   otra asignación.
   ──────────────────────────────────────────────────────────── */

/** Con qué tipo abre el alta según el grupo desde el que se pidió. */
const TIPO_DEL_GRUPO: Record<string, TipoNuevo> = {
  calificada: 'Tarea calificada',
  'no-calificada': 'Tarea no calificada',
  evaluacion: 'Evaluación',
  material: 'Clase',
  anuncio: 'Anuncio',
}

/** Lo que se está haciendo a la derecha. */
type Panel =
  | { modo: 'vacio' }
  | { modo: 'pieza'; pieza: PiezaSeleccionada }
  /* `bimestreId` nulo es «todavía no eligió»: se usa el último bimestre, que
     es en el que el docente suele estar trabajando. */
  | { modo: 'nuevo'; tipo: TipoNuevo; bimestreId: string | null }

export default function MaterialDeAsignacion({
  asignacionId,
  curso,
  busqueda,
  pestanas,
  cargandoPestanas = false,
  errorPestanas = null,
  sinAsignacion,
}: {
  /** La asignación a editar; sin ella, el panel explica por qué está vacío. */
  asignacionId: string | undefined
  /** Nombre del curso: rotula la tabla de notas de una actividad. */
  curso: string
  busqueda: string
  /** Cómo se eligió la asignación: los cursos del aula o las aulas del curso. */
  pestanas?: ReactNode
  /** Mientras las pestañas llegan, la lista se queda en gris. */
  cargandoPestanas?: boolean
  errorPestanas?: ErrorApi | null
  /** Qué decir cuando no hay ninguna asignación que mostrar. */
  sinAsignacion: { titulo: string; texto: string }
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular
  const material = useMaterialCurso(asignacionId)
  const plan: Bimestre[] = useMemo(
    () => aPlanDeBimestres(material.plan, material.anuncios),
    [material.plan, material.anuncios]
  )

  const [panel, setPanel] = useState<Panel>({ modo: 'vacio' })
  /** «Configuración» o «Notas» dentro de una actividad abierta. */
  const [solapa, setSolapa] = useState<'ficha' | 'notas'>('ficha')
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  /* «Cambios guardados · hh:mm»: se ve arriba del formulario después de
     guardar una edición, y se va al abrir otra pieza o al volver a editar. */
  const [guardado, setGuardado] = useState<string | null>(null)
  const marcarGuardado = () =>
    setGuardado(
      `Cambios guardados · ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`
    )

  /* Lo abierto se busca en el plan vigente en cada render: si el docente lo
     borra desde su portal mientras está abierto acá, el panel vuelve al vacío
     en vez de quedarse con la ficha de algo que ya no existe. */
  const abierta = panel.modo === 'pieza' ? panel.pieza : null
  const bimestre = abierta ? (plan.find(b => b.id === abierta.unidadId) ?? null) : null
  const actividad =
    abierta?.clase === 'actividad'
      ? (bimestre?.actividades.find(a => a.id === abierta.id) ?? null)
      : null
  const contenido =
    abierta?.clase === 'contenido'
      ? (bimestre?.contenidos.find(c => c.id === abierta.id) ?? null)
      : null
  const anuncio =
    abierta?.clase === 'anuncio'
      ? (bimestre?.anuncios.find(a => a.id === abierta.id) ?? null)
      : null

  /** Dónde cae lo que se está creando. */
  const destinoNuevo =
    panel.modo === 'nuevo'
      ? (plan.find(b => b.id === panel.bimestreId) ?? plan[plan.length - 1] ?? null)
      : null

  /* El cuerpo de una lección y las preguntas de una evaluación se piden
     aparte: no viajan con el temario porque serían tantas peticiones como
     piezas tenga el curso. */
  const cuerpo = useContenidoDe(contenido?.id ?? null, asignacionId)
  const examen = useCuestionarioDe(
    actividad?.tipo === 'evaluacion' ? actividad.id : null,
    asignacionId
  )
  const evaluacion = aCamposDeEvaluacion(examen.cuestionario)

  const alGuardar = async (accion: () => Promise<unknown>) => {
    setGuardando(true)
    setFallo(null)
    setGuardado(null)
    try {
      await accion()
      return true
    } catch (problema: unknown) {
      setFallo(
        problema instanceof ErrorApi ? mensajeAmable(problema) : 'No se pudo guardar el cambio.'
      )
      return false
    } finally {
      setGuardando(false)
    }
  }

  const eliminarConfirmando = async (nombre: string, accion: () => Promise<unknown>) => {
    if (!window.confirm(`¿Eliminar “${nombre}”? Esta acción no se puede deshacer.`)) return
    if (await alGuardar(accion)) setPanel({ modo: 'vacio' })
  }

  /* Un cambio hecho desde el portal del docente relee este plan. El gris se
     queda en la columna de la izquierda; con algo abierto a la derecha no se
     pinta, que sería quitarle la ficha de debajo a quien la está editando. */
  const releyendo = useRefrescoVisible(
    material.refrescando && panel.modo === 'vacio' && !guardando
  )

  const primeraCarga = (cargandoPestanas || material.cargando) && plan.length === 0

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-[18px]">
      {(errorPestanas || material.error) && (
        <EstadoCarga
          cargando={false}
          error={errorPestanas ?? material.error}
          recargar={material.recargar}
          que="el material"
        />
      )}

      {pestanas && <div className="shrink-0 pb-3">{pestanas}</div>}

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {/* ── Izquierda: lo publicado, por familia ─────────────── */}
        <aside className="flex min-h-0 shrink-0 flex-col lg:w-[320px]">
          {primeraCarga || releyendo ? (
            <ListaMaterialEsqueleto />
          ) : (
            <ListaMaterial
              plan={material.plan}
              anuncios={material.anuncios}
              abierta={abierta}
              busqueda={busqueda}
              onElegir={pieza => {
                setPanel({ modo: 'pieza', pieza })
                setSolapa('ficha')
                setFallo(null)
                setGuardado(null)
              }}
              onCrear={grupo => {
                setPanel({
                  modo: 'nuevo',
                  tipo: TIPO_DEL_GRUPO[grupo] ?? 'Clase',
                  bimestreId: null,
                })
                setFallo(null)
              }}
            />
          )}
        </aside>

        {/* ── Derecha: la ficha de lo elegido ──────────────────── */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[14px] bg-surface-container-low dark:bg-surface-container-lowest">
          {primeraCarga ? (
            <FichaEsqueleto />
          ) : panel.modo === 'nuevo' ? (
            plan.length === 0 ? (
              /* Todo cuelga de un bimestre: sin ninguno no hay dónde crear.
                 El docente lo abre desde su temario; acá se ofrece lo mismo
                 para no dejar al administrativo en un callejón. */
              <SinBimestres
                guardando={guardando}
                fallo={fallo}
                onCrear={() => void alGuardar(() => material.crearUnidad(`${rotuloPeriodo} 1`))}
              />
            ) : (
              <>
                <SelectorBimestre
                  plan={plan}
                  valor={destinoNuevo?.id ?? ''}
                  onCambio={id => setPanel({ ...panel, bimestreId: id })}
                />
                <FormularioMaterial
                  asignacionId={asignacionId}
                  key={`nuevo-${panel.tipo}-${destinoNuevo?.id ?? ''}`}
                  bimestre={destinoNuevo ?? BIMESTRE_VACIO}
                  tipoInicial={panel.tipo}
                  guardando={guardando}
                  fallo={fallo}
                  onCancelar={() => setPanel({ modo: 'vacio' })}
                  onEnviar={nuevo => {
                    if (!destinoNuevo) return
                    void alGuardar(() => agregarMaterialEn(material, destinoNuevo.id, nuevo)).then(
                      ok => {
                        if (ok) setPanel({ modo: 'vacio' })
                      }
                    )
                  }}
                />
              </>
            )
          ) : actividad && bimestre ? (
            <>
              <Solapas
                valor={solapa}
                onCambio={setSolapa}
                calificable={actividad.tipo !== 'no-calificada'}
              />

              {solapa === 'ficha' ? (
                <FormularioMaterial
                  asignacionId={asignacionId}
                  /* La clave incluye si el cuestionario ya llegó: hasta que lo
                     hace, el formulario se armaría con la evaluación sin
                     preguntas y guardarla las borraría. */
                  key={`${actividad.id}-${examen.cuestionario ? 'con' : 'sin'}-preguntas`}
                  bimestre={bimestre}
                  actividad={{
                    ...actividad,
                    intentos: evaluacion.intentos ?? actividad.intentos,
                    tiempoLimite: evaluacion.limiteMinutos ?? undefined,
                    preguntas: evaluacion.preguntas,
                  }}
                  guardando={guardando}
                  fallo={fallo}
                  guardado={guardado}
                  onCancelar={() => setPanel({ modo: 'vacio' })}
                  onEliminar={() => {
                    void eliminarConfirmando(actividad.titulo, () =>
                      material.eliminarActividad(actividad.id)
                    )
                  }}
                  onEnviar={resultado => {
                    if (resultado.clase !== 'actividad') return
                    void alGuardar(() =>
                      guardarActividadEn(
                        material,
                        bimestre.id,
                        resultado.actividad,
                        actividad.publicado
                      )
                    ).then(ok => ok && marcarGuardado())
                  }}
                />
              ) : (
                <CalificacionesActividad
                  key={actividad.id}
                  actividad={{ id: actividad.id, titulo: actividad.titulo }}
                  curso={curso}
                  onCerrar={() => setSolapa('ficha')}
                  onActualizada={material.recargar}
                />
              )}
            </>
          ) : contenido && bimestre ? (
            cuerpo.cargando && cuerpo.bloques.length === 0 ? (
              <FichaEsqueleto />
            ) : (
              <EditorContenido
                key={contenido.id}
                contenido={
                  {
                    ...contenido,
                    tipo: inferirTipoDeContenido(cuerpo.bloques),
                    bloques: cuerpo.bloques,
                  } satisfies Contenido
                }
                bimestre={bimestre}
                guardando={guardando}
                fallo={fallo}
                guardado={guardado}
                onCancelar={() => setPanel({ modo: 'vacio' })}
                onEliminar={() => {
                  void eliminarConfirmando(contenido.titulo, () =>
                    material.eliminarContenido(contenido.id)
                  )
                }}
                onGuardar={editado => {
                  void alGuardar(async () => {
                    await guardarContenidoEn(material, bimestre.id, editado)
                    if (editado.publicado !== contenido.publicado) {
                      await material.publicarContenido(contenido.id, editado.publicado)
                    }
                  }).then(ok => ok && marcarGuardado())
                }}
              />
            )
          ) : anuncio && bimestre ? (
            <FormularioMaterial
              asignacionId={asignacionId}
              key={anuncio.id}
              bimestre={bimestre}
              anuncio={anuncio}
              tipoInicial="Anuncio"
              guardando={guardando}
              fallo={fallo}
              guardado={guardado}
              onCancelar={() => setPanel({ modo: 'vacio' })}
              onEliminar={() => {
                void eliminarConfirmando(anuncio.titulo, () =>
                  material.eliminarAnuncio(anuncio.id)
                )
              }}
              onEnviar={resultado => {
                if (resultado.clase !== 'anuncio') return
                void alGuardar(async () => {
                  await guardarAnuncioEn(material, bimestre.id, resultado.anuncio)
                  if (resultado.anuncio.visible !== anuncio.visible) {
                    await material.publicarAnuncio(anuncio.id, resultado.anuncio.visible)
                  }
                }).then(ok => ok && marcarGuardado())
              }}
            />
          ) : (
            <Vacio hayAsignacion={Boolean(asignacionId)} sinAsignacion={sinAsignacion} />
          )}
        </section>
      </div>
    </div>
  )
}

/** Un bimestre de relleno para cuando el curso todavía no tiene ninguno. */
const BIMESTRE_VACIO: Bimestre = {
  id: '',
  numero: 1,
  titulo: 'Bimestre 1',
  publicado: false,
  contenidos: [],
  actividades: [],
  anuncios: [],
}

/**
 * Las dos caras de una actividad: cómo está configurada y qué notas tiene.
 *
 * Separadas y no una debajo de la otra porque son dos trabajos distintos —se
 * entra a corregir una nota o a mover una fecha, nunca a las dos cosas— y
 * juntas obligarían a recorrer el formulario entero para llegar a la tabla.
 */
function Solapas({
  valor,
  onCambio,
  calificable,
}: {
  valor: 'ficha' | 'notas'
  onCambio: (valor: 'ficha' | 'notas') => void
  /** Una tarea no calificada no tiene notas que corregir. */
  calificable: boolean
}) {
  const opciones = [
    { id: 'ficha' as const, label: 'Configuración' },
    ...(calificable ? [{ id: 'notas' as const, label: 'Notas' }] : []),
  ]

  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-outline-variant px-5 pt-4">
      {opciones.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => onCambio(id)}
          aria-current={id === valor ? 'page' : undefined}
          className={`-mb-px flex h-9 items-center border-b-2 px-3 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
            id === valor
              ? 'border-on-surface font-semibold text-on-surface'
              : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/**
 * En qué bimestre cae lo que se crea.
 *
 * El docente crea siempre desde dentro de un bimestre de su temario, así que
 * nunca tiene que elegirlo. Acá se entra por el tipo —«Evaluaciones», «+»— y
 * el bimestre hay que decirlo; sin esto todo caía en el primero.
 */
function SelectorBimestre({
  plan,
  valor,
  onCambio,
}: {
  plan: Bimestre[]
  valor: string
  onCambio: (id: string) => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-outline-variant px-5 py-3">
      <span className="text-[11px] font-semibold text-on-surface-variant">Crear en</span>
      {plan.map(b => {
        const elegido = b.id === valor
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => onCambio(b.id)}
            aria-pressed={elegido}
            title={b.titulo}
            className={`flex h-7 items-center rounded-full border px-3 text-[11px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              elegido
                ? 'border-primary bg-primary-container text-primary'
                : 'border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {rotuloPeriodo} {b.numero}
          </button>
        )
      })}
    </div>
  )
}

function SinBimestres({
  guardando,
  fallo,
  onCrear,
}: {
  guardando: boolean
  fallo: string | null
  onCrear: () => void
}) {
  const { singular, plural } = useRotuloPeriodo()
  return (
    <div className="m-auto flex max-w-[360px] flex-col items-center gap-2 px-6 py-16 text-center">
      <ClipboardList size={22} strokeWidth={1.75} className="text-on-surface-variant" />
      <p className="text-[13px] font-semibold text-on-surface">
        Este curso no tiene {plural.toLowerCase()}
      </p>
      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        Todo lo que se publica cuelga de un {singular.toLowerCase()}. Abrí el primero para poder
        crear tareas, evaluaciones y material.
      </p>
      <button
        type="button"
        onClick={onCrear}
        disabled={guardando}
        className="mt-2 flex h-9 items-center rounded-[7px] bg-action px-4 text-[13px] font-semibold text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
      >
        {guardando ? 'Creando…' : `Crear el ${singular} 1`}
      </button>
      {fallo && <p className="text-[11px] font-medium text-error">{fallo}</p>}
    </div>
  )
}

function Vacio({
  hayAsignacion,
  sinAsignacion,
}: {
  hayAsignacion: boolean
  sinAsignacion: { titulo: string; texto: string }
}) {
  return (
    <div className="m-auto flex max-w-[360px] flex-col items-center gap-2 px-6 py-16 text-center">
      <ClipboardList size={22} strokeWidth={1.75} className="text-on-surface-variant" />
      <p className="text-[13px] font-semibold text-on-surface">
        {hayAsignacion ? 'Elegí algo de la lista' : sinAsignacion.titulo}
      </p>
      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        {hayAsignacion
          ? 'Al abrir una tarea, una evaluación o una pieza de material vas a poder cambiar todo lo que configura el docente, y corregir las notas que ya puso.'
          : sinAsignacion.texto}
      </p>
    </div>
  )
}

function ListaMaterialEsqueleto() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-5">
      <span className="sr-only">Cargando el material del curso…</span>
      {Array.from({ length: 3 }, (_, grupo) => (
        <div key={grupo} className="flex flex-col gap-2">
          <Esqueleto className="h-3 w-32" />
          <Esqueleto className="h-14 w-full rounded-xl" />
          <Esqueleto className="h-14 w-full rounded-xl" />
        </div>
      ))}
    </div>
  )
}

function FichaEsqueleto() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-4 p-5">
      <span className="sr-only">Cargando la ficha…</span>
      <Esqueleto className="h-7 w-40 rounded-full" />
      <Esqueleto className="h-10 w-full rounded-2xl" />
      <Esqueleto className="h-28 w-full rounded-2xl" />
      <Esqueleto className="h-10 w-2/3 rounded-2xl" />
    </div>
  )
}
