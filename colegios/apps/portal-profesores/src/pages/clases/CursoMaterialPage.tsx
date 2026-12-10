import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  Circle,
  Check,
  FileText,
  Video,
  Link as LinkIcon,
  Clock,
  Info,
  Users,
  Megaphone,
  EllipsisVertical,
  LoaderCircle,
  Pencil,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { ContenidoEsqueleto, TemarioEsqueleto } from '../../components/esqueletos/Curso'
import LinkifiedText from '../../components/LinkifiedText'
import {
  aCamposDeEvaluacion,
  agregarMaterialEn,
  api,
  useAhora,
  useConsulta,
  aPlanDeBimestres,
  guardarActividadEn,
  guardarAnuncioEn,
  guardarContenidoEn,
  BotonLector,
  CabeceraLector,
  EditorContenido,
  ErrorApi,
  ESTILO_ACTIVIDAD,
  ESTILO_CONTENIDO,
  EstadoCarga,
  FormularioMaterial,
  inferirTipoDeContenido,
  mensajeAmable,
  VistaPreviaArchivo,
  type ActividadMaterial as Actividad,
  type Bimestre,
  type BloqueEditable,
  type ContenidoMaterial as Contenido,
  type CursoAnuncio,
  type MaterialNuevo,
  type TipoNuevo,
  useRotuloPeriodo
} from '@kooaly/api'
import { useCuenta, useCursos } from '../../datos'
import { useContenidoDe, useCuestionarioDe, useMaterialCurso } from '../../datos/material'

const FILTROS = ['Contenido', 'Tareas', 'Evaluaciones', 'Anuncios'] as const
type Filtro = (typeof FILTROS)[number]

/** Qué se está viendo a la derecha. */
type Seleccion = { tipo: 'contenido' | 'actividad' | 'anuncio'; id: string }

/**
 * Sangría lateral de la página. Con el temario a la vista es el margen de
 * siempre; al ocultarlo, crece hasta dejar la columna de lectura centrada.
 * Va como padding —y no como `max-width` con `mx-auto`— porque el padding es
 * una longitud y se puede animar; `max-width: none` no.
 */
const SANGRIA_ABIERTO = 'px-6'
const SANGRIA_CERRADO = 'px-6 lg:px-[max(1.5rem,calc((100%_-_1440px)/2))]'

/** Curva y duración que comparten el rail, el lector y la cabecera. */
const TRANSICION =
  'transition-[padding,width,margin,opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'

export default function CursoMaterialPage() {
  const { cursos } = useCursos()
  const cuenta = useCuenta()
  const { cursoId } = useParams()
  const navegar = useNavigate()
  /* La actividad que pide el enlace (`?actividad=`): el panel de actividades
     semanales llega con ella para abrir la tarea y no la portada del curso. */
  const [parametros] = useSearchParams()
  const actividadPedida = parametros.get('actividad')
  /* Puede no haber curso todavía: la lista llega del servidor, y en el primer
     render está vacía. Antes se leía `curso.titulo` directamente y la pantalla
     se caía con «Cannot read properties of undefined» antes de pintar nada. */
  const curso = cursos.find(c => c.id === cursoId) ?? cursos[0] ?? null

  /*
   * El plan sale de la base y no del estado de la pantalla: unidades,
   * lecciones, actividades y avisos. Lo que el docente escribe o sube se
   * guarda de inmediato, así que recargar la página no pierde nada.
   */
  /*
   * La clase en vivo del curso: la reunión de Meet que crea el backend y que
   * dura mientras el docente está dentro. Se relee cuando se crea o termina
   * una (`programacion.clase_en_vivo_*`), así el botón vuelve solo.
   */
  const ahora = useAhora()
  const clases = useConsulta(senal => api.clasesEnVivo(senal), [], { temas: ['programacion'] })
  const claseAbierta = clases.datos?.find(
    c => c.asignacionId === curso?.id && new Date(c.terminaEn).getTime() > ahora.getTime()
  )
  const [creandoClase, setCreandoClase] = useState(false)
  const [falloClase, setFalloClase] = useState<string | null>(null)

  const crearClase = async () => {
    if (!curso || claseAbierta) return
    /* La pestaña se abre ya, dentro del clic: abierta después de esperar al
       servidor, el navegador la tomaría por una ventana emergente y la
       bloquearía. Se le pone la dirección de Meet cuando llega. */
    const ventana = window.open('', '_blank')
    if (ventana) ventana.opener = null
    setCreandoClase(true)
    setFalloClase(null)
    try {
      const clase = await api.crearClaseEnVivo(curso.id)
      if (ventana) ventana.location.href = clase.meetUrl
      else window.open(clase.meetUrl, '_blank', 'noopener,noreferrer')
      clases.recargar()
    } catch (problema) {
      ventana?.close()
      setFalloClase(mensajeAmable(problema))
    } finally {
      setCreandoClase(false)
    }
  }

  const material = useMaterialCurso(curso?.id)
  const plan: Bimestre[] = useMemo(
    () => aPlanDeBimestres(material.plan, material.anuncios),
    [material.plan, material.anuncios]
  )

  const [filtro, setFiltro] = useState<Filtro>('Contenido')
  const [panelAbierto, setPanelAbierto] = useState(true)
  const [abiertosPorMano, setAbiertosPorMano] = useState<Record<string, boolean>>({})

  /* La primera unidad se abre sola; el resto lo manda la mano. Derivarlo así
     —y no fijarlo en el estado inicial— importa porque el plan llega del
     servidor: con el estado inicial se calcularía con la lista vacía. */
  const abiertos = useMemo(
    () => ({ ...(plan[0] ? { [plan[0].id]: true } : {}), ...abiertosPorMano }),
    [plan, abiertosPorMano]
  )
  /** Id del material que se está editando; `null` es solo lectura. */
  const [editandoId, setEditandoId] = useState<string | null>(null)
  /* En qué anda el guardado. Antes no había ninguno: si la llamada fallaba, el
     botón se quedaba mudo y parecía que no hacía nada. */
  const [guardando, setGuardando] = useState(false)
  const [falloGuardado, setFalloGuardado] = useState<string | null>(null)

  /**
   * Corre una acción de guardado avisando de en qué anda.
   *
   * Cierra el editor solo si salió bien: si falla, el formulario sigue abierto
   * con lo escrito en vez de tragárselo.
   */
  const alGuardar = async (accion: () => Promise<unknown>) => {
    setGuardando(true)
    setFalloGuardado(null)
    try {
      await accion()
      setEditandoId(null)
      setCreandoEn(null)
      return true
    } catch (problema: unknown) {
      setFalloGuardado(
        problema instanceof ErrorApi ? mensajeAmable(problema) : 'No se pudo guardar. Probá de nuevo.'
      )
      return false
    } finally {
      setGuardando(false)
    }
  }
  /** Bimestre y tipo con los que se abrió el alta; `null` es ninguna. */
  const [creandoEn, setCreandoEn] = useState<{
    bimestreId: string
    tipo: TipoNuevo
  } | null>(null)

  /** Contenidos, actividades y anuncios en fila, en el orden del plan: es lo
      que recorren «Atrás» y «Siguiente». */
  const recorrido = useMemo<Seleccion[]>(
    () => [
      ...plan.flatMap<Seleccion>(b => [
        ...b.contenidos.map(c => ({ tipo: 'contenido' as const, id: c.id })),
        ...b.actividades.map(a => ({ tipo: 'actividad' as const, id: a.id })),
      ]),
      ...plan.flatMap(b => b.anuncios.map(a => ({ tipo: 'anuncio' as const, id: a.id }))),
    ],
    [plan]
  )

  /* Igual que el plan: lo elegido se guarda solo cuando el docente elige, y
     el punto de partida se deriva del recorrido en cada render. */
  const [elegido, setElegido] = useState<Seleccion | null>(() =>
    actividadPedida ? { tipo: 'actividad', id: actividadPedida } : null
  )
  const seleccion: Seleccion =
    elegido && recorrido.some(r => r.tipo === elegido.tipo && r.id === elegido.id)
      ? elegido
      : (recorrido[0] ?? { tipo: 'contenido', id: '' })
  const setSeleccion = setElegido

  /** Moverse a otra pieza cierra la edición: se edita lo que se está viendo. */
  const elegir = (destino: Seleccion) => {
    setSeleccion(destino)
    setEditandoId(null)
    setCreandoEn(null)
  }

  /* Un enlace nuevo con la página ya montada —otra actividad, u otro curso por
     la misma ruta— manda sobre lo elegido a mano. Se compara en el render, sin
     efecto, para no pintar un cuadro con la pieza vieja. */
  const [pedidaAtendida, setPedidaAtendida] = useState(actividadPedida)
  if (actividadPedida !== pedidaAtendida) {
    setPedidaAtendida(actividadPedida)
    if (actividadPedida) {
      elegir({ tipo: 'actividad', id: actividadPedida })
      /* «Anuncios» no lista actividades: la tarjeta quedaría fuera de vista. */
      if (filtro === 'Anuncios') setFiltro('Contenido')
    }
  }

  /* La tarjeta pedida puede caer en el tercer bimestre, fuera de la vista: se
     lleva al centro del temario una sola vez, cuando ya está pintada. Se mueve
     solo la lista —`scrollIntoView` desplazaría también el marco de la página,
     que tiene el desborde oculto—. */
  const listaRef = useRef<HTMLDivElement>(null)
  const centrada = useRef<string | null>(null)
  useEffect(() => {
    if (!actividadPedida || centrada.current === actividadPedida) return
    if (seleccion.tipo !== 'actividad' || seleccion.id !== actividadPedida) return
    const lista = listaRef.current
    const tarjeta = lista?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!lista || !tarjeta) return
    centrada.current = actividadPedida
    const desfase = tarjeta.getBoundingClientRect().top - lista.getBoundingClientRect().top
    lista.scrollTop += desfase - (lista.clientHeight - tarjeta.offsetHeight) / 2
  })

  /**
   * Guarda el material editado, con su cuerpo en el orden compuesto.
   *
   * Los bloques de archivo que todavía no tienen identificador del almacén se
   * descartan: es un adjunto cuya subida no terminó, y enlazarlo dejaría en la
   * lección un hueco que el alumno no puede abrir.
   */
  const guardarContenido = (bimestreId: string, editado: Contenido) =>
    alGuardar(() => guardarContenidoEn(material, bimestreId, editado))

  const eliminarConConfirmacion = async (nombre: string, accion: () => Promise<unknown>) => {
    if (!window.confirm(`¿Eliminar “${nombre}”? Esta acción no se puede deshacer.`)) return
    const eliminado = await alGuardar(accion)
    if (eliminado) setElegido(null)
  }

  /**
   * Publica una pieza o la devuelve a borrador. Escribe en el plan —y no en el
   * lector— para que el temario de la izquierda cambie de distintivo en el
   * mismo momento, sin tener que abrir el editor.
   */
  const cambiarVisibilidad = async (_bimestreId: string, pieza: Seleccion, visible: boolean) => {
    if (pieza.tipo === 'contenido') {
      await material.publicarContenido(pieza.id, visible)
    } else if (pieza.tipo === 'actividad') {
      /* Volver a borrador la oculta a los alumnos, pero no borra lo que ya
         entregaron: reaparece tal cual al publicarla de nuevo. */
      await material.publicarActividad(pieza.id, visible)
    } else {
      await material.publicarAnuncio(pieza.id, visible)
    }
  }

  /** Cada contenido y cada actividad, junto al bimestre del que cuelgan. */
  const contenidos = useMemo(
    () => plan.flatMap(bimestre => bimestre.contenidos.map(c => ({ bimestre, contenido: c }))),
    [plan]
  )
  const actividades = useMemo(
    () => plan.flatMap(bimestre => bimestre.actividades.map(a => ({ bimestre, actividad: a }))),
    [plan]
  )

  const contenidoBase =
    seleccion.tipo === 'contenido'
      ? contenidos.find(c => c.contenido.id === seleccion.id)
      : undefined

  /* El cuerpo de la lección abierta: sus bloques, en orden. */
  const cuerpo = useContenidoDe(contenidoBase?.contenido.id ?? null, curso?.id)

  const contenidoActivo = useMemo(
    () =>
      contenidoBase
        ? {
            ...contenidoBase,
            contenido: {
              ...contenidoBase.contenido,
              /* El tipo real solo se conoce cuando el cuerpo terminó de cargar:
                 antes de eso, `contenidoBase.contenido.tipo` es siempre 'clase'
                 —el temario no lleva el tipo, solo sus bloques—. */
              tipo: cuerpo.datos ? inferirTipoDeContenido(cuerpo.bloques) : contenidoBase.contenido.tipo,
              bloques: cuerpo.bloques,
            },
          }
        : undefined,
    [contenidoBase, cuerpo.bloques, cuerpo.datos]
  )
  const actividadBase =
    seleccion.tipo === 'actividad'
      ? actividades.find(a => a.actividad.id === seleccion.id)
      : undefined

  /* Las preguntas de la evaluación abierta: sin esto, editarla partía de un
     cuestionario en blanco y guardar borraba el que ya tenía. */
  const examen = useCuestionarioDe(
    actividadBase?.actividad.tipo === 'evaluacion' ? actividadBase.actividad.id : null,
    curso?.id
  )

  const actividadActiva = useMemo(() => {
    if (!actividadBase) return undefined
    if (!examen.cuestionario) return actividadBase
    const evaluacion = aCamposDeEvaluacion(examen.cuestionario)
    return {
      ...actividadBase,
      actividad: {
        ...actividadBase.actividad,
        intentos: evaluacion.intentos ?? actividadBase.actividad.intentos,
        tiempoLimite: evaluacion.limiteMinutos ?? undefined,
        preguntas: evaluacion.preguntas,
      },
    }
  }, [actividadBase, examen.cuestionario])
  const anuncios = useMemo(
    () => plan.flatMap(bimestre => bimestre.anuncios.map(a => ({ bimestre, anuncio: a }))),
    [plan]
  )
  const anuncioActivo =
    seleccion.tipo === 'anuncio' ? anuncios.find(a => a.anuncio.id === seleccion.id) : undefined
  const bimestreCreando = creandoEn ? plan.find(b => b.id === creandoEn.bimestreId) : undefined

  const alternar = (id: string) => setAbiertosPorMano(prev => ({ ...prev, [id]: !abiertos[id] }))

  /**
   * Cuelga del bimestre lo que devolvió el formulario y abre la pieza recién
   * creada, para que el docente vea en el acto lo que acaba de publicar.
   */
  const guardarAnuncio = (bimestreId: string, editado: CursoAnuncio) =>
    alGuardar(() => guardarAnuncioEn(material, bimestreId, editado))

  /**
   * Guarda la actividad: la crea si es nueva y la actualiza si ya existía.
   *
   * Editarla no hacía nada hasta ahora —el servidor solo admitía crearla y
   * publicarla—, así que corregir el enunciado de una tarea cerraba el editor
   * y perdía el cambio.
   */
  const guardarActividad = (bimestreId: string, editada: Actividad) =>
    alGuardar(() =>
      guardarActividadEn(material, bimestreId, editada, actividadBase?.actividad.publicado)
    )

  /**
   * Cuelga del bimestre lo que devolvió el formulario.
   *
   * Se guarda antes de cerrar el alta: si la llamada falla, el formulario
   * sigue abierto con lo escrito en vez de desaparecer y perderlo.
   */
  const agregarMaterial = (bimestreId: string, nuevo: MaterialNuevo) =>
    alGuardar(async () => {
      await agregarMaterialEn(material, bimestreId, nuevo)
      setAbiertosPorMano(prev => ({ ...prev, [bimestreId]: true }))
    })

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background pb-20 md:pb-0">
          {/* ── Cabecera del curso ───────────────────────────────── */}
          <header
            className={`flex shrink-0 items-center gap-3 py-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO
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

            <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold leading-8 text-on-surface">
              {curso?.titulo ?? 'Cargando…'}
            </h1>

            {falloClase && (
              <p role="alert" className="max-w-[320px] text-right text-xs font-medium leading-4 text-error">
                {falloClase}
              </p>
            )}

            {/* Único acceso suelto de la cabecera: el equivalente docente del
                «Unirte a la clase» del portal de alumnos. Crea la reunión y
                deja al docente dentro. Mientras está en Meet la clase sigue
                en vivo y acá solo se avisa; cuando sale, termina y vuelve
                el botón. */}
            {claseAbierta ? (
              <span
                role="status"
                title="Estás dando esta clase en Google Meet. Termina cuando salís de la reunión."
                className="flex h-9 shrink-0 items-center gap-2 rounded-[7px] bg-primary-container px-4 text-[13px] font-semibold leading-5 text-on-primary-container"
              >
                {/* Punto latiendo, como el «Unirte» del alumno: está en vivo. */}
                <span className="relative flex h-[7px] w-[7px] shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-[7px] w-[7px] rounded-full bg-primary" />
                </span>
                Clase en vivo
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void crearClase()}
                disabled={!curso || creandoClase}
                title="Crear la clase en vivo de este curso en Google Meet"
                className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] bg-action px-4 text-[13px] font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-70"
              >
                {creandoClase ? (
                  <LoaderCircle size={15} strokeWidth={2.25} className="animate-spin" />
                ) : (
                  <Video size={15} strokeWidth={2.25} />
                )}
                {creandoClase ? 'Creando…' : 'Crear clase'}
              </button>
            )}
          </header>

          {/* La primera carga la cuenta el esqueleto del temario, que ocupa
              el sitio del plan. Acá quedan las recargas y los fallos. */}
          {((material.cargando && plan.length > 0) || material.error) && (
            <div className={`shrink-0 pb-3 ${panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO}`}>
              <EstadoCarga
                cargando={material.cargando && plan.length > 0}
                error={material.error}
                recargar={material.recargar}
                que="el material del curso"
              />
            </div>
          )}

          {/* ── Cuerpo: temario + lector ─────────────────────────── */}
          <div
            className={`flex min-h-0 flex-1 overflow-hidden pb-4 ${TRANSICION} ${
              panelAbierto ? SANGRIA_ABIERTO : SANGRIA_CERRADO
            }`}
          >
            {/* El temario vive dentro de una sola caja, con el mismo radio que
                el lector de la derecha. El fondo va un punto por debajo del de
                las tarjetas para que estas se despeguen sin necesitar borde. */}
            <aside
              className={`flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-low dark:bg-background ${TRANSICION} ${
                panelAbierto
                  ? 'lg:mr-5 lg:w-[440px] lg:opacity-100'
                  : 'lg:invisible lg:mr-0 lg:w-0 lg:opacity-0'
              }`}
            >
              {/* Filtros — franja blanca fija, separada por una hairline */}
              <div className="flex shrink-0 items-start gap-2 border-b border-outline-variant bg-surface py-2 pl-4 pr-2">
                {FILTROS.map(f => {
                  const activo = f === filtro
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFiltro(f)}
                      aria-pressed={activo}
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold leading-4 outline-none transition-[background-color,color,border-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary active:scale-95 motion-reduce:transition-none ${
                        activo
                          ? 'border border-transparent bg-primary-container text-primary'
                          : 'border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                      }`}
                    >
                      {f}
                    </button>
                  )
                })}
              </div>

              {/* Lista — el `py` interior no es estético: el halo del bimestre
                  desplegado se derrama unos 12px fuera de su caja, y sin ese
                  aire lo recorta el borde de la zona que se desplaza. */}
              <div
                ref={listaRef}
                className="scroll-con-flechas mb-1.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3"
              >
                {material.cargando && plan.length === 0 && <TemarioEsqueleto />}

                {/* «Contenido» arma el plan académico: el bimestre y, debajo, sus
                    actividades; una barra cierra cada bloque. */}
                {filtro === 'Contenido' &&
                  plan.map(bimestre => (
                    <Fragment key={bimestre.id}>
                      <TarjetaBimestre
                        bimestre={bimestre}
                        abierto={!!abiertos[bimestre.id]}
                        onAlternar={() => alternar(bimestre.id)}
                        contenidoActivoId={
                          seleccion.tipo === 'contenido' ? seleccion.id : undefined
                        }
                        onElegirContenido={id => elegir({ tipo: 'contenido', id })}
                        onRenombrar={titulo => material.renombrarUnidad(bimestre.id, titulo)}
                        onCrear={() =>
                          setCreandoEn({
                            bimestreId: bimestre.id,
                            tipo: 'Clase',
                          })
                        }
                      />

                      {bimestre.actividades.map(actividad => (
                        <TarjetaActividad
                          key={actividad.id}
                          actividad={actividad}
                          activa={seleccion.tipo === 'actividad' && seleccion.id === actividad.id}
                          onClick={() => elegir({ tipo: 'actividad', id: actividad.id })}
                        />
                      ))}

                      <SeparadorBloque />
                    </Fragment>
                  ))}

                {/* En «Tareas» no hay bimestres que abrir: cada tarjeta se
                    rotula con el bimestre al que pertenece. */}
                {filtro === 'Tareas' &&
                  plan
                    .filter(b => b.actividades.some(actividad => actividad.tipo !== 'evaluacion'))
                    .map(bimestre => (
                      <Fragment key={bimestre.id}>
                        <RotuloBimestre numero={bimestre.numero} />
                        {bimestre.actividades
                          .filter(actividad => actividad.tipo !== 'evaluacion')
                          .map(actividad => (
                          <TarjetaActividad
                            key={actividad.id}
                            actividad={actividad}
                            activa={seleccion.tipo === 'actividad' && seleccion.id === actividad.id}
                            onClick={() => elegir({ tipo: 'actividad', id: actividad.id })}
                          />
                          ))}
                      </Fragment>
                    ))}

                {filtro === 'Evaluaciones' &&
                  plan
                    .filter(b => b.actividades.some(actividad => actividad.tipo === 'evaluacion'))
                    .map(bimestre => (
                      <Fragment key={bimestre.id}>
                        <RotuloBimestre numero={bimestre.numero} />
                        {bimestre.actividades
                          .filter(actividad => actividad.tipo === 'evaluacion')
                          .map(actividad => (
                            <TarjetaActividad
                              key={actividad.id}
                              actividad={actividad}
                              activa={seleccion.tipo === 'actividad' && seleccion.id === actividad.id}
                              onClick={() => elegir({ tipo: 'actividad', id: actividad.id })}
                            />
                          ))}
                      </Fragment>
                    ))}

                {/* Los anuncios también cuelgan de un bimestre, así que se
                    agrupan igual que las tareas y se crean dentro de uno. */}
                {filtro === 'Anuncios' &&
                  plan.map(bimestre => (
                    <Fragment key={bimestre.id}>
                      <RotuloBimestre numero={bimestre.numero} />

                      {bimestre.anuncios.map(anuncio => (
                        <TarjetaAnuncio
                          key={anuncio.id}
                          anuncio={anuncio}
                          leido={anuncio.leido}
                          activa={seleccion.tipo === 'anuncio' && seleccion.id === anuncio.id}
                          onClick={() => {
                            elegir({ tipo: 'anuncio', id: anuncio.id })
                            /* La lectura se guarda: es de cada persona, así que
                               al recargar el aviso sigue marcado. */
                            void material.marcarAnuncioLeido(anuncio.id)
                          }}
                        />
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setCreandoEn({
                            bimestreId: bimestre.id,
                            tipo: 'Anuncio',
                          })
                        }
                        className="flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-[7px] border border-dashed border-outline-variant px-4 text-sm font-semibold leading-5 text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Añadir anuncio
                      </button>
                    </Fragment>
                  ))}
              </div>
            </aside>

            {/* Columna derecha: el lector y, debajo, la barra de avance. */}
            <div className="hidden min-w-0 flex-1 flex-col lg:flex">
              {/* La caja no es la que se desplaza: lo hace un hijo separado de
                  los cantos por un margen, para que las flechas de la barra no
                  caigan sobre las esquinas redondeadas. */}
              <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface">
                <div className="scroll-con-flechas mb-3 mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {bimestreCreando ? (
                    <FormularioMaterial
                      asignacionId={curso?.id}
                      key={`nuevo-${bimestreCreando.id}`}
                      bimestre={bimestreCreando}
                      tipoInicial={creandoEn?.tipo}
                      guardando={guardando}
                      fallo={falloGuardado}
                      onEnviar={nuevo => {
                        void agregarMaterial(bimestreCreando.id, nuevo)
                      }}
                      onCancelar={() => setCreandoEn(null)}
                    />
                  ) : anuncioActivo ? (
                    editandoId === anuncioActivo.anuncio.id ? (
                      <FormularioMaterial
                        asignacionId={curso?.id}
                        key={`editar-${anuncioActivo.anuncio.id}`}
                        bimestre={anuncioActivo.bimestre}
                        anuncio={anuncioActivo.anuncio}
                        guardando={guardando}
                        fallo={falloGuardado}
                        onEnviar={resultado => {
                          if (resultado.clase === 'anuncio') {
                            void guardarAnuncio(anuncioActivo.bimestre.id, resultado.anuncio)
                          }
                        }}
                        onCancelar={() => setEditandoId(null)}
                        onEliminar={() =>
                          void eliminarConConfirmacion(anuncioActivo.anuncio.titulo, () =>
                            material.eliminarAnuncio(anuncioActivo.anuncio.id)
                          )
                        }
                      />
                    ) : (
                      <LectorAnuncio
                        key={anuncioActivo.anuncio.id}
                        anuncio={anuncioActivo.anuncio}
                        bimestre={anuncioActivo.bimestre}
                        autor={cuenta.nombreCompleto || 'Docente'}
                        onEditar={() => setEditandoId(anuncioActivo.anuncio.id)}
                        onCambiarEstado={visible =>
                          cambiarVisibilidad(
                            anuncioActivo.bimestre.id,
                            { tipo: 'anuncio', id: anuncioActivo.anuncio.id },
                            visible
                          )
                        }
                      />
                    )
                  ) : actividadActiva ? (
                    editandoId === actividadActiva.actividad.id ? (
                      <FormularioMaterial
                        asignacionId={curso?.id}
                        key={`editar-${actividadActiva.actividad.id}`}
                        bimestre={actividadActiva.bimestre}
                        actividad={actividadActiva.actividad}
                        guardando={guardando}
                        fallo={falloGuardado}
                        onEnviar={resultado => {
                          if (resultado.clase === 'actividad') {
                            void guardarActividad(actividadActiva.bimestre.id, resultado.actividad)
                          }
                        }}
                        onCancelar={() => setEditandoId(null)}
                        onEliminar={() =>
                          void eliminarConConfirmacion(actividadActiva.actividad.titulo, () =>
                            material.eliminarActividad(actividadActiva.actividad.id)
                          )
                        }
                      />
                    ) : (
                      <LectorActividad
                        key={actividadActiva.actividad.id}
                        actividad={actividadActiva.actividad}
                        bimestre={actividadActiva.bimestre}
                        onCalificar={() =>
                          navegar(
                            actividadActiva.actividad.tipo === 'evaluacion'
                              ? `/clases/${curso?.id ?? ''}/evaluacion/${actividadActiva.actividad.id}`
                              : `/clases/${curso?.id ?? ''}/tarea/${actividadActiva.actividad.id}`
                          )
                        }
                        onEditar={() => setEditandoId(actividadActiva.actividad.id)}
                        onCambiarEstado={publicado =>
                          cambiarVisibilidad(
                            actividadActiva.bimestre.id,
                            {
                              tipo: 'actividad',
                              id: actividadActiva.actividad.id,
                            },
                            publicado
                          )
                        }
                      />
                    )
                  ) : contenidoActivo ? (
                    editandoId === contenidoActivo.contenido.id ? (
                      <EditorContenido
                        key={`editor-${contenidoActivo.contenido.id}-${cuerpo.cargando ? 'cargando' : 'listo'}`}
                        contenido={contenidoActivo.contenido}
                        bimestre={contenidoActivo.bimestre}
                        guardando={guardando}
                        fallo={falloGuardado}
                        onGuardar={editado => {
                          void guardarContenido(contenidoActivo.bimestre.id, editado)
                        }}
                        onCancelar={() => setEditandoId(null)}
                        onEliminar={() =>
                          void eliminarConConfirmacion(contenidoActivo.contenido.titulo, () =>
                            material.eliminarContenido(contenidoActivo.contenido.id)
                          )
                        }
                      />
                    ) : (
                      <LectorContenido
                        key={contenidoActivo.contenido.id}
                        contenido={contenidoActivo.contenido}
                        bimestre={contenidoActivo.bimestre}
                        cargando={cuerpo.cargando}
                        onEditar={() => setEditandoId(contenidoActivo.contenido.id)}
                        onCambiarEstado={publicado =>
                          cambiarVisibilidad(
                            contenidoActivo.bimestre.id,
                            {
                              tipo: 'contenido',
                              id: contenidoActivo.contenido.id,
                            },
                            publicado
                          )
                        }
                      />
                    )
                  ) : (
                    <div className="flex h-full items-center justify-center px-6 py-16">
                      <p className="text-center text-sm font-medium text-on-surface-variant">
                        Elegí algo del temario para verlo acá.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/* ── Temario ─────────────────────────────────────────────────────────── */

/**
 * Tarjeta de bimestre. Cuando está desplegada se remarca con un halo del color
 * de acento, que es lo que la separa del resto de la columna. Dentro van sus
 * clases y su material, y el menú para crear algo nuevo en él.
 */
function TarjetaBimestre({
  bimestre,
  abierto,
  onAlternar,
  contenidoActivoId,
  onElegirContenido,
  onRenombrar,
  onCrear,
}: {
  bimestre: Bimestre
  abierto: boolean
  onAlternar: () => void
  contenidoActivoId?: string
  onElegirContenido: (id: string) => void
  /** Cambia el título de la sección; «Bimestre N» no se edita: sale del número. */
  onRenombrar: (titulo: string) => Promise<void>
  onCrear: () => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState(bimestre.titulo)
  const [guardando, setGuardando] = useState(false)
  const [falloTitulo, setFalloTitulo] = useState<string | null>(null)
  /* Esc también saca el foco del campo, y el `blur` guardaría lo escrito: la
     marca le avisa que esta vez se descarta. */
  const descartando = useRef(false)

  const empezarEdicion = () => {
    setBorrador(bimestre.titulo)
    setFalloTitulo(null)
    descartando.current = false
    setEditando(true)
  }

  const guardarTitulo = async () => {
    if (descartando.current || guardando) return
    const titulo = borrador.trim()
    if (!titulo || titulo === bimestre.titulo) {
      setEditando(false)
      return
    }
    setGuardando(true)
    setFalloTitulo(null)
    try {
      await onRenombrar(titulo)
      setEditando(false)
    } catch (e) {
      setFalloTitulo(e instanceof ErrorApi ? mensajeAmable(e) : 'No se pudo guardar el título.')
    } finally {
      setGuardando(false)
    }
  }
  const publicados = bimestre.contenidos.filter(c => c.publicado).length
  const avance = bimestre.contenidos.length ? publicados / bimestre.contenidos.length : 0

  return (
    <div
      /* El bimestre va sin contorno: lo separa del lienzo la sombra, no un
         borde. Las actividades sí lo llevan, y ese contraste es lo que
         distingue los dos tipos de tarjeta en la columna. */
      className={`group shrink-0 overflow-hidden rounded-2xl bg-surface transition-[box-shadow,background-color] duration-200 dark:bg-surface-container-lowest ${
        abierto
          ? 'shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10),0_0_0_1px_var(--color-brand-a30)]'
          : 'shadow-sm hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low'
      }`}
    >
      <div
        /* Al pasar el mouse la cabecera se oscurece apenas un punto: quien
           marca la selección es la sombra, no el relleno. */
        className={`relative transition-colors duration-200 ${
          abierto
            ? 'bg-surface-container-low'
            : 'bg-surface group-hover:bg-surface-container-low dark:bg-surface-container-lowest dark:group-hover:bg-surface-container-low'
        }`}
      >
        {editando ? (
          /* Solo el título se vuelve campo: el rótulo del periodo sale del
             número de la sección y no se escribe a mano. */
          <form
            onSubmit={e => {
              e.preventDefault()
              void guardarTitulo()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-3"
          >
            <AnilloAvance valor={avance} />

            <span className="min-w-0 flex-1">
              <label
                htmlFor={`titulo-${bimestre.id}`}
                className="block text-xs font-semibold leading-4 text-on-surface-variant"
              >
                {rotuloPeriodo} {bimestre.numero}
              </label>
              <input
                id={`titulo-${bimestre.id}`}
                autoFocus
                value={borrador}
                maxLength={200}
                disabled={guardando}
                onChange={e => setBorrador(e.target.value)}
                onFocus={e => e.currentTarget.select()}
                onBlur={() => void guardarTitulo()}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    descartando.current = true
                    setEditando(false)
                  }
                }}
                placeholder="Título de la sección"
                className="-mx-1 block w-[calc(100%+0.5rem)] rounded-[5px] bg-surface px-1 text-sm font-bold leading-5 text-on-surface outline-none ring-1 ring-primary placeholder:font-medium placeholder:text-on-surface-variant disabled:opacity-60"
              />
              {falloTitulo && (
                <span role="alert" className="mt-1 block text-[11px] font-medium leading-4 text-error">
                  {falloTitulo}
                </span>
              )}
            </span>

            {guardando && (
              <LoaderCircle size={16} strokeWidth={2} className="shrink-0 animate-spin text-on-surface-variant" />
            )}
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={onAlternar}
              aria-expanded={abierto}
              /* El hueco de la derecha es para el lápiz y la flecha, que se
                 dibujan encima: un botón no puede llevar otro adentro. */
              className="flex w-full items-center gap-2.5 py-3 pl-3.5 pr-[76px] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <AnilloAvance valor={avance} />

              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold leading-4 text-on-surface-variant">
                  {rotuloPeriodo} {bimestre.numero}
                </span>
                <span className="block truncate text-sm font-bold leading-5 text-on-surface">
                  {bimestre.titulo}
                </span>
              </span>
            </button>

            {/* El lápiz aparece al pasar por la sección; en pantallas táctiles,
                donde no hay «pasar», queda siempre a la vista. */}
            <button
              type="button"
              onClick={empezarEdicion}
              aria-label={`Editar el título del ${rotuloPeriodo} ${bimestre.numero}`}
              title="Editar título"
              className="absolute right-10 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[7px] text-on-surface-variant opacity-0 outline-none transition-[opacity,background-color,color] hover:bg-surface-container hover:text-on-surface focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <Pencil size={14} strokeWidth={2} />
            </button>

            <ChevronDown
              size={20}
              strokeWidth={1.67}
              aria-hidden
              className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant transition-transform duration-300 ${
                abierto ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </div>

      {/* Cuerpo */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col gap-2 border-t border-outline-variant/70 px-3.5 pb-3.5 pt-1.5">
            <div className="flex flex-col gap-0.5">
              {bimestre.contenidos.length === 0 ? (
                <p className="px-2 py-3 text-xs font-medium text-on-surface-variant">
                  Todavía no hay clases ni material en este bimestre.
                </p>
              ) : (
                bimestre.contenidos.map(contenido => (
                  <FilaContenido
                    key={contenido.id}
                    contenido={contenido}
                    activa={contenido.id === contenidoActivoId}
                    onClick={() => onElegirContenido(contenido.id)}
                  />
                ))
              )}
            </div>

            <BotonCrear onCrear={onCrear} />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Alta dentro del bimestre. No abre un menú: el tipo se elige en el propio
 * formulario, que se despliega en el panel derecho — así el docente ve lo que
 * está creando con todo el ancho, y no dentro de la columna del temario.
 */
function BotonCrear({ onCrear }: { onCrear: () => void }) {
  return (
    <button
      type="button"
      onClick={onCrear}
      className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-outline-variant px-4 text-sm font-semibold leading-5 text-primary outline-none transition-colors hover:border-primary hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      Añadir material
    </button>
  )
}

/** Anillo de avance del bimestre: se rellena con lo que ya está publicado. */
function AnilloAvance({ valor }: { valor: number }) {
  const radio = 8.75
  const circunferencia = 2 * Math.PI * radio

  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 -rotate-90" aria-hidden>
      <circle
        cx="12"
        cy="12"
        r={radio}
        fill="none"
        strokeWidth="2.5"
        className="stroke-outline-variant"
      />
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

function FilaContenido({
  contenido,
  activa,
  onClick,
}: {
  contenido: Contenido
  activa: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa ? 'true' : undefined}
      /* Selección como la del rail lateral: el elegido se rellena con un gris
         más marcado que el del hover, así los dos estados no se confunden. */
      className={`flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        activa ? 'bg-outline-variant' : 'hover:bg-surface-container'
      }`}
    >
      {/* Glifo suelto, de trazo grueso: verde cuando ya lo ven los alumnos,
          círculo vacío mientras siga en borrador. */}
      {contenido.publicado ? (
        <Check size={16} strokeWidth={2.5} className="shrink-0 text-success" />
      ) : (
        <Circle size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      )}

      <span
        className={`min-w-0 flex-1 truncate text-sm font-medium leading-[18.2px] ${
          activa ? 'text-on-surface' : 'text-on-surface-variant'
        }`}
      >
        {contenido.titulo}
      </span>
    </button>
  )
}

/**
 * Rótulo de bimestre del filtro «Tareas»: el nombre y una línea que corre
 * hasta el borde, para agrupar sin necesitar una caja.
 */
function RotuloBimestre({ numero }: { numero: number }) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  return (
    <div className="flex shrink-0 items-center gap-3 pt-1">
      <span className="shrink-0 text-sm font-normal leading-5 text-on-surface-variant">
        {rotuloPeriodo} {numero}
      </span>
      <span aria-hidden className="h-px flex-1 bg-outline-variant" />
    </div>
  )
}

/**
 * Barra que cierra un bloque «bimestre + sus actividades». No llega a los
 * bordes de la columna: queda centrada y más corta, para que se lea como un
 * respiro entre grupos y no como el borde de una tarjeta.
 */
function SeparadorBloque() {
  return (
    <div aria-hidden className="my-1 flex shrink-0 justify-center">
      <span className="h-0.5 w-[304px] max-w-full rounded-full bg-outline-variant" />
    </div>
  )
}

/** Caja compartida por las tarjetas de actividad y de anuncio. */
function CajaSeleccionable({
  activa,
  onClick,
  children,
  conBorde = true,
}: {
  activa: boolean
  onClick: () => void
  children: React.ReactNode
  /** Las tarjetas de tarea y evaluación no llevan contorno gris; el aviso sí. */
  conBorde?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa ? 'true' : undefined}
      /* Elegida, se marca con el contorno de acento —el mismo halo que el
         bimestre desplegado—, que se apaga al pasar a otra. */
      className={`flex w-full shrink-0 flex-col items-center gap-3 rounded-[14px] border bg-surface px-4 py-3.5 text-left outline-none transition-[box-shadow,background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest ${
        activa
          ? 'border-primary shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10)]'
          : `${conBorde ? 'border-outline-variant dark:border-transparent' : 'border-transparent'} shadow-xs hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:shadow-none dark:hover:bg-surface-container-low`
      }`}
    >
      {children}
    </button>
  )
}

function TarjetaActividad({
  actividad,
  activa,
  onClick,
}: {
  actividad: Actividad
  activa: boolean
  onClick: () => void
}) {
  const { Icono, label } = ESTILO_ACTIVIDAD[actividad.tipo]
  const completa = actividad.entregados >= actividad.total
  /* Verde cuando entregaron todos, ámbar mientras falte gente. */
  const tono = completa
    ? 'bg-success-container text-on-success-container'
    : 'bg-warning-container text-on-warning-container'

  return (
    <CajaSeleccionable activa={activa} onClick={onClick} conBorde={false}>
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Icono size={17} strokeWidth={1.24} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-base font-bold leading-6 text-on-surface">{actividad.titulo}</span>
        </span>

        {/* En borrador no hay entregas que contar: se marca como los anuncios. */}
        {actividad.publicado ? (
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold leading-3 ${tono}`}>
            {actividad.entregados}/{actividad.total}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-surface-container px-3 py-1 text-xs font-semibold leading-3 text-on-surface-variant">
            Borrador
          </span>
        )}
      </div>

      <div aria-hidden className="h-px w-full bg-outline-variant" />

      <div className="flex w-full flex-col gap-2">
        <div className="flex w-full items-center gap-2">
          <Info size={14} strokeWidth={1.02} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
            {label}
          </span>
        </div>
        <div className="flex w-full items-center gap-2">
          <Clock size={14} strokeWidth={1.02} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
            Cierra: {actividad.hasta}
          </span>
        </div>
      </div>
    </CajaSeleccionable>
  )
}

function TarjetaAnuncio({
  anuncio,
  leido,
  activa,
  onClick,
}: {
  anuncio: CursoAnuncio
  leido: boolean
  activa: boolean
  onClick: () => void
}) {
  return (
    <CajaSeleccionable activa={activa} onClick={onClick}>
      <div className="flex w-full items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Megaphone size={17} strokeWidth={1.24} className="shrink-0 text-on-surface-variant" />
          <span className="truncate text-sm font-bold leading-[21px] text-on-surface">
            {anuncio.titulo}
          </span>
        </span>

        {!anuncio.visible ? (
          <span className="shrink-0 rounded-full bg-surface-container px-3 py-1 text-xs font-semibold leading-3 text-on-surface-variant">
            Borrador
          </span>
        ) : (
          !leido && (
            <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold leading-3 text-primary">
              Nuevo
            </span>
          )
        )}
      </div>

      <div aria-hidden className="h-px w-full bg-outline-variant" />

      <div className="flex w-full items-center gap-2">
        <Clock size={14} strokeWidth={1.02} className="shrink-0 text-on-surface-variant" />
        <span className="truncate text-xs font-normal leading-[18px] text-on-surface-variant">
          {anuncio.fecha}
        </span>
      </div>
    </CajaSeleccionable>
  )
}


/**
 * Menú de los tres puntos del lector. Hoy lleva una sola decisión —si la pieza
 * la ven los alumnos o sigue en borrador— y la plantea como las dos opciones
 * posibles con una marca en la vigente, en vez de como un interruptor: así se
 * lee de un vistazo en qué estado está sin tener que interpretar el verbo.
 *
 * Se cierra con Escape, al elegir o al pulsar fuera, igual que el menú de
 * cuenta de la barra superior.
 */
function MenuEstado({
  publicado,
  onCambiar,
}: {
  publicado: boolean
  onCambiar: (publicado: boolean) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setAbierto(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [abierto])

  /* Elegir el estado vigente no llama al servidor: publicar lo ya publicado
     lo rechaza el backend como conflicto. */
  const elegir = (valor: boolean) => {
    if (valor !== publicado) onCambiar(valor)
    setAbierto(false)
  }

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAbierto(v => !v)}
        aria-label="Más opciones"
        aria-haspopup="menu"
        aria-expanded={abierto}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface shadow-xs outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary ${
          abierto ? 'bg-surface-container text-on-surface' : 'text-on-surface-variant'
        }`}
      >
        <EllipsisVertical size={18} strokeWidth={1.5} />
      </button>

      <div
        role="menu"
        aria-label="Visibilidad"
        className={`absolute right-0 top-full z-50 mt-2 w-[268px] origin-top-right overflow-hidden rounded-[14px] border border-outline-variant bg-surface p-1.5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-150 ease-out ${
          abierto ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant">
          Visibilidad
        </p>
        <OpcionEstado
          activa={publicado}
          onClick={() => elegir(true)}
          titulo="Publicado"
          detalle="Los alumnos lo ven dentro del curso."
        />
        <OpcionEstado
          activa={!publicado}
          onClick={() => elegir(false)}
          titulo="Borrador"
          detalle="Queda oculto hasta que lo publiques."
        />
      </div>
    </div>
  )
}

/** Una de las dos visibilidades posibles, con la marca en la que rige. */
function OpcionEstado({
  activa,
  titulo,
  detalle,
  onClick,
}: {
  activa: boolean
  titulo: string
  detalle: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={activa}
      onClick={onClick}
      className="flex w-full items-start justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-semibold leading-4 text-on-surface">{titulo}</span>
        <span className="text-[11px] font-normal leading-4 text-on-surface-variant">{detalle}</span>
      </span>
      {activa && <Check size={14} strokeWidth={2} className="mt-0.5 shrink-0 text-primary" />}
    </button>
  )
}

/** Rejilla de datos de la actividad, con separadores entre columnas. */
function Metadatos({ datos }: { datos: { rotulo: string; valor: string }[] }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-outline-variant sm:grid-cols-3 lg:grid-cols-5">
      {datos.map(({ rotulo, valor }) => (
        <div
          key={rotulo}
          className="flex flex-col gap-1 border-b border-r border-outline-variant px-4 py-3 last:border-r-0"
        >
          <dt className="truncate text-[11px] font-semibold uppercase leading-4 tracking-wide text-on-surface-variant">
            {rotulo}
          </dt>
          <dd className="truncate text-sm font-bold leading-5 text-on-surface">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-bold leading-5 text-on-surface">{titulo}</h3>
      {children}
    </section>
  )
}

function LectorActividad({
  actividad,
  bimestre,
  onCalificar,
  onEditar,
  onCambiarEstado,
}: {
  actividad: Actividad
  bimestre: Bimestre
  onCalificar: () => void
  onEditar: () => void
  onCambiarEstado: (publicado: boolean) => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  const { label } = ESTILO_ACTIVIDAD[actividad.tipo]
  const pendientes = Math.max(actividad.total - actividad.entregados, 0)

  return (
    <article className="flex flex-col gap-5 p-5">
      {/* Aviso de corrección */}
      <p className="rounded-2xl border border-outline-variant bg-primary-container px-4 py-3 text-[13px] font-medium leading-5 text-on-primary-container">
        Podés ir avanzando con la calificación o esperar la notificación cuando finalice esta
        actividad.
      </p>

      <CabeceraLector
        estado={actividad.publicado ? 'Publicado' : 'Borrador'}
        publicado={actividad.publicado}
      >
        <MenuEstado publicado={actividad.publicado} onCambiar={onCambiarEstado} />
        <BotonLector onClick={onEditar}>Editar</BotonLector>
        <BotonLector onClick={onCalificar} principal>
          Calificar
        </BotonLector>
      </CabeceraLector>

      {/* Identidad de la actividad */}
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold leading-8 text-on-surface">
          {actividad.titulo}
        </h2>
        <p className="text-[13px] font-medium leading-5 text-on-surface-variant">
          {label} · {actividad.resumen} · {rotuloPeriodo} {bimestre.numero}
        </p>
        <p className="text-[13px] font-normal leading-5 text-on-surface-variant">
          Disponible para estudiantes {actividad.desde} — Hasta {actividad.hasta}
        </p>
      </div>

      <Metadatos
        datos={[
          {
            rotulo: 'Puntaje máximo',
            valor: actividad.puntajeMaximo ? String(actividad.puntajeMaximo) : '—',
          },
          { rotulo: 'Tarea grupal', valor: actividad.grupal ? 'Sí' : 'No' },
          { rotulo: 'Intentos', valor: String(actividad.intentos) },
          { rotulo: 'Criterio de nota', valor: actividad.criterioNota },
          {
            rotulo: 'Entregas',
            valor: `${actividad.entregados}/${actividad.total}`,
          },
        ]}
      />

      <Seccion titulo="Indicaciones">
        <p className="text-sm font-normal leading-6 text-on-surface-variant">
          {actividad.indicaciones}
        </p>
      </Seccion>

      {actividad.archivos && actividad.archivos.length > 0 && (
        <Seccion titulo={actividad.archivos.length === 1 ? 'Archivo adjunto' : 'Archivos adjuntos'}>
          <ul className="flex flex-col gap-2">
            {actividad.archivos.map(a => (
              <li
                key={a.id}
                className="flex items-center gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3"
              >
                <FileText
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-on-surface-variant"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
                  {a.nombre}
                </span>
                <span className="shrink-0 text-xs font-normal text-on-surface-variant">
                  {a.peso}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      {actividad.entregables.length > 0 && (
        <Seccion titulo="Requisitos de entrega">
          <ul className="flex flex-col gap-2">
            {actividad.entregables.map(entregable => (
              <li key={entregable} className="flex items-start gap-2.5">
                <span
                  aria-hidden
                  className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
                <span className="min-w-0 flex-1 text-sm font-medium text-primary">
                  {entregable}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion titulo="Avance de entregas">
        <p className="flex items-center gap-2 text-sm font-normal leading-6 text-on-surface-variant">
          <Users size={16} strokeWidth={1.5} className="shrink-0" />
          {actividad.entregados} de {actividad.total} entregaron · {pendientes} sin entregar
        </p>
      </Seccion>
    </article>
  )
}

function LectorContenido({
  contenido,
  bimestre,
  cargando,
  onEditar,
  onCambiarEstado,
}: {
  contenido: Contenido
  bimestre: Bimestre
  /* El cuerpo —descripción, enlace y archivos— llega en una segunda consulta,
     aparte del temario: el título ya está y lo demás todavía no. */
  cargando: boolean
  onEditar: () => void
  onCambiarEstado: (publicado: boolean) => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  const { label } = ESTILO_CONTENIDO[contenido.tipo]

  return (
    <article className="flex flex-col gap-5 p-5">
      <CabeceraLector
        estado={contenido.publicado ? 'Publicado' : 'Borrador'}
        publicado={contenido.publicado}
      >
        <MenuEstado publicado={contenido.publicado} onCambiar={onCambiarEstado} />
        <BotonLector onClick={onEditar} principal>
          Editar
        </BotonLector>
      </CabeceraLector>

      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold leading-8 text-on-surface">{contenido.titulo}</h2>
        <p className="text-[13px] font-medium leading-5 text-on-surface-variant">
          {label} · {rotuloPeriodo} {bimestre.numero} — {bimestre.titulo}
        </p>
      </div>

      {/* El cuerpo, tal como lo va a leer el alumno: cada pieza en el sitio
          en que se la puso, sin agrupar los adjuntos al final. */}
      {cargando && contenido.bloques.length === 0 ? (
        <ContenidoEsqueleto />
      ) : contenido.bloques.length === 0 ? (
        <p className="text-sm font-normal leading-6 text-on-surface-variant">
          Esta clase todavía no tiene contenido. Pulsá «Editar» para componerlo.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {contenido.bloques.map(bloque => (
            <BloqueLeido key={bloque.clave} bloque={bloque} />
          ))}
        </div>
      )}
    </article>
  )
}

/** Un bloque del cuerpo, como lo verá el alumno. */
function BloqueLeido({ bloque }: { bloque: BloqueEditable }) {
  if (bloque.tipo === 'texto') {
    /* Con formato, lo que se guardó ya es el HTML que escribió el editor
       —saneado en el servidor antes de llegar acá—; sin la marca es texto de
       antes de este editor, y se sigue leyendo con enlaces detectados a mano. */
    if (bloque.html) {
      return (
        <div
          className="text-sm font-normal leading-6 text-on-surface [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{ __html: bloque.texto }}
        />
      )
    }
    return (
      <p className="whitespace-pre-line text-sm font-normal leading-6 text-on-surface">
        <LinkifiedText text={bloque.texto} />
      </p>
    )
  }

  if ('url' in bloque) {
    const Icono = bloque.tipo === 'video' ? Video : LinkIcon
    return (
      <a
        href={bloque.url}
        target="_blank"
        rel="noreferrer"
        className="group inline-flex w-fit max-w-full items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icono size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
        <span className="min-w-0 truncate text-sm font-medium text-primary">
          {bloque.titulo || bloque.url}
        </span>
      </a>
    )
  }

  return (
    <VistaPreviaArchivo
      archivo={{
        id: bloque.clave,
        archivoId: bloque.archivoId,
        nombre: bloque.nombre,
        peso: bloque.peso,
      }}
      alto={bloque.tipo === 'imagen' ? 'h-[min(52vh,560px)]' : 'h-[min(76vh,860px)]'}
    />
  )
}

/* ── Editor de material ──────────────────────────────────────────────── */

function LectorAnuncio({
  anuncio,
  bimestre,
  autor,
  onEditar,
  onCambiarEstado,
}: {
  anuncio: CursoAnuncio
  bimestre: Bimestre
  /** Quién firma el aviso: el docente en sesión. */
  autor: string
  onEditar: () => void
  onCambiarEstado: (visible: boolean) => void
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  return (
    <article className="flex flex-col gap-5 p-5">
      <CabeceraLector
        estado={anuncio.visible ? 'Publicado' : 'Borrador'}
        publicado={anuncio.visible}
      >
        <MenuEstado publicado={anuncio.visible} onCambiar={onCambiarEstado} />
        <BotonLector onClick={onEditar}>Editar</BotonLector>
      </CabeceraLector>

      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold leading-8 text-on-surface">{anuncio.titulo}</h2>
        <p className="text-[13px] font-medium leading-5 text-on-surface-variant">
          {autor} · {anuncio.fecha} · {rotuloPeriodo} {bimestre.numero}
        </p>
      </div>

      <div className="flex flex-col gap-[15px]">
        {anuncio.cuerpo.map(bloque => <BloqueLeido key={bloque.clave} bloque={bloque} />)}
      </div>
    </article>
  )
}
