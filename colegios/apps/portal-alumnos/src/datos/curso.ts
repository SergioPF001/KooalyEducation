/**
 * La página de un curso, armada con datos reales.
 *
 * El temario, las actividades y lo que el alumno entregó salen del backend; la
 * pantalla sigue trabajando con las mismas formas que tenía de maqueta, así
 * que no cambia nada de lo que se ve. Lo que cambia es de dónde viene.
 *
 * Se carga por capas, y cada capa cuando hace falta:
 *
 *  1. **El esquema** (`useCursoDetalle`): temario, índice de actividades y de
 *     avisos, y el avance propio. Solo títulos, fechas y estados: es lo que
 *     pinta el temario, y es lo único que se pide al entrar al curso.
 *  2. **El detalle de lo que se abre** (`useLeccion`, `useActividadDetalle`,
 *     `useAnuncio`): el cuerpo de la lección, la consigna de la tarea, el texto
 *     del aviso. Cada uno se pide al abrirlo, y solo ese.
 *
 * Con cien lecciones y treinta tareas, un alumno que lee una lección hace una
 * petición de detalle, no ciento treinta. Multiplicado por los alumnos que
 * entran a la vez, es la diferencia entre aguantar o no la hora de clase.
 */
import { useCallback, useMemo } from 'react'
import {
  api,
  formatoPeso,
  useConsulta,
  useSalaAsignacion,
  parrafosDeConsigna,
  type Actividad,
  type ActividadResumen,
  type AnuncioResumen,
  type BloqueLeccion,
  type CambioMaterial,
  type TemarioUnidad,
  useRotuloPeriodo
} from '@kooaly/api'
import { useHorario } from './contexto-horario'
import type {
  BloqueContenido,
  Anuncio,
  CursoDetalle,
  Entrega,
  EntregaEstado,
  Evaluacion,
  ItemPlan,
  Leccion,
  Modulo,
} from '../data/curso-detalle'

/**
 * El esquema del curso: cabecera, temario, entregas y evaluaciones, sin el
 * cuerpo de ninguna. Las tres listas viajan en resumen.
 *
 * `asignacionId` es el que lleva la dirección de la página. Se busca entre los
 * cursos del propio alumno: si no está, el curso no existe para él, sea porque
 * el identificador es de otro o porque está mal escrito.
 */
export function useCursoDetalle(asignacionId: string | undefined) {
  /* Los cursos del alumno ya los pidió el portal al entrar: no se piden otra vez. */
  const { asignaciones, cargandoAsignaciones, errorAsignaciones } = useHorario()

  const suyo = asignaciones.find(c => c.id === asignacionId)
  const titulo = suyo?.curso ?? ''
  /* Solo se pide el esquema de un curso que es suyo: sin esto, una dirección
     ajena dispararía tres peticiones que el servidor rechazaría. */
  const propio = suyo ? suyo.id : null

  const temario = useConsulta(
    senal => (propio ? api.temario(propio, senal) : Promise.resolve([] as TemarioUnidad[])),
    [propio],
    { temas: ['contenido'] }
  )

  const actividades = useConsulta(
    senal =>
      propio
        ? api.resumenDeActividades(propio, senal)
        : Promise.resolve([] as ActividadResumen[]),
    [propio],
    { temas: ['actividades', 'entregas', 'calificacion'] }
  )

  const anuncios = useConsulta(
    senal =>
      propio
        ? api.resumenDeAnuncios(propio, senal)
        : Promise.resolve([] as AnuncioResumen[]),
    [propio],
    { temas: ['contenido'] }
  )

  /* En qué punto está cada cosa para *este* alumno. Va aparte porque la
     actividad es la misma para toda la sección y la entrega es suya: sin esto
     el temario enseñaba «Pendiente» en una tarea ya entregada. */
  const mias = useConsulta(senal => api.misPendientes(senal), [], {
    temas: ['actividades', 'entregas', 'calificacion'],
  })

  const avance = useMemo(() => {
    const mapa = new Map<string, EstadoPropio>()
    for (const a of mias.datos ?? []) {
      mapa.set(a.actividadId, {
        entregada: a.entregada,
        calificada: a.estadoEntrega === 'corregida' || a.nota !== null,
        nota: a.nota,
        intentosMax: a.intentosMax,
        intentosUsados: a.intentosUsados,
      })
    }
    return mapa
  }, [mias.datos])

  const rotuloPeriodo = useRotuloPeriodo().singular
  const curso: CursoDetalle = useMemo(
    () =>
      armar(
        propio ?? '',
        titulo,
        temario.datos ?? [],
        actividades.datos ?? [],
        anuncios.datos ?? [],
        avance,
        rotuloPeriodo
      ),
    [propio, titulo, temario.datos, actividades.datos, anuncios.datos, avance, rotuloPeriodo]
  )

  const recargar = useCallback(() => {
    temario.recargar()
    actividades.recargar()
    anuncios.recargar()
    mias.recargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [temario.recargar, actividades.recargar, anuncios.recargar, mias.recargar])

  /* Si el docente publica, edita o guarda algo de este curso mientras el
     alumno lo tiene abierto, el temario y las actividades se refrescan solos. */
  useSalaAsignacion(propio, recargar)

  return {
    curso,
    asignacionId: propio,
    /** Ya se sabe qué cursos tiene el alumno y este no está entre ellos. */
    noExiste: !cargandoAsignaciones && !errorAsignaciones && !suyo,
    cargando: cargandoAsignaciones || temario.cargando || actividades.cargando || anuncios.cargando,
    /* Lo que se relee en segundo plano, separado por bloque: el temario y las
       actividades se pintan en sitios distintos de la pantalla y cada uno
       enseña su esqueleto sin tocar al otro. */
    refrescandoTemario: temario.refrescando || mias.refrescando,
    refrescandoActividades: actividades.refrescando || mias.refrescando,
    refrescandoAnuncios: anuncios.refrescando,
    refrescando:
      temario.refrescando ||
      actividades.refrescando ||
      anuncios.refrescando ||
      mias.refrescando,
    error: errorAsignaciones ?? temario.error ?? actividades.error ?? anuncios.error,
    recargar,
    /** Al terminar de leer una lección solo cambia su estado en el temario.
       Exponer esta recarga puntual evita volver a pedir tareas y avisos. */
    recargarTemario: temario.recargar,
    recargarAnuncios: anuncios.recargar,
  }
}

/** Lo que este alumno ya hizo con una actividad. */
interface EstadoPropio {
  entregada: boolean
  calificada: boolean
  nota: number | null
  intentosMax: number | null
  intentosUsados: number
}

/** El cuerpo de la lección abierta. */
export function useLeccion(leccionId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    senal =>
      leccionId ? api.bloquesDeLeccion(leccionId, senal) : Promise.resolve([] as BloqueLeccion[]),
    [leccionId],
    { temas: ['contenido'] }
  )

  /* Si el docente vuelve a guardar esta misma lección mientras el alumno la
     tiene abierta, el cuerpo se refresca solo. */
  useSalaAsignacion(
    asignacionId,
    useCallback(
      cambio => {
        if (cambio.leccionId === leccionId) consulta.recargar()
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [leccionId, consulta.recargar]
    )
  )

  const contenido: BloqueContenido[] = (consulta.datos ?? []).map(aBloque)

  return { ...consulta, contenido }
}

/**
 * Cuando el docente cambia algo del ítem abierto, se vuelve a pedir solo ese.
 *
 * El aviso de la sala dice qué cambió; cada visor mira únicamente su campo.
 */
function useRecargarSi(
  asignacionId: string | null,
  campo: 'actividadId' | 'anuncioId',
  id: string | null,
  recargar: () => void
) {
  useSalaAsignacion(
    asignacionId,
    useCallback(
      (cambio: CambioMaterial) => {
        if (id && cambio[campo] === id) recargar()
      },
      [campo, id, recargar]
    )
  )
}

/** La consigna de la tarea o evaluación abierta. */
export function useActividadDetalle(actividadId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    senal => (actividadId ? api.actividad(actividadId, senal) : Promise.resolve(null)),
    [actividadId],
    { temas: ['actividades', 'entregas', 'calificacion'] }
  )
  useRecargarSi(asignacionId, 'actividadId', actividadId, consulta.recargar)
  return consulta
}

/** El texto del aviso abierto; al recibirlo, queda marcado como leído. */
export function useAnuncio(anuncioId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    senal => (anuncioId ? api.anuncio(anuncioId, senal) : Promise.resolve(null)),
    [anuncioId],
    { temas: ['contenido'] }
  )
  useRecargarSi(asignacionId, 'anuncioId', anuncioId, consulta.recargar)
  return consulta
}

/**
 * Un bloque del backend, en la forma que pinta el lector.
 *
 * El lector sabe de párrafos, subtítulos, listas, imágenes, archivos y
 * enlaces; los archivos los abre con la vista previa, igual que el material
 * del docente. Los tipos que no conoce —vídeo, podcast— se traducen a un
 * enlace con su título: se ve el material en lugar de desaparecer, que es lo
 * que pasaría descartándolos.
 */
function aBloque(bloque: BloqueLeccion): BloqueContenido {
  const dato = (campo: string): string => {
    const valor = bloque.contenido[campo]
    return typeof valor === 'string' ? valor : ''
  }

  switch (bloque.tipo) {
    case 'texto':
      return {
        tipo: 'parrafo',
        texto: dato('texto'),
        ...(bloque.contenido.formato === 'html' ? { html: true } : {}),
      }

    case 'imagen':
      return {
        tipo: 'imagen',
        /* El identificador va tal cual: el lector pide los bytes a la API con
           la sesión puesta. Antes solo llegaba el texto alternativo, así que
           una imagen del docente se veía como un recuadro con su nombre. */
        ...(bloque.archivo ? { archivoId: bloque.archivo.id } : {}),
        alt: dato('alt') || bloque.archivo?.nombre || 'Imagen de la lección',
        ...(dato('pie') ? { pie: dato('pie') } : {}),
      }

    case 'archivo':
      /* Sin ficha es que el archivo se borró después de enlazarlo: se avisa
         en vez de dejar un visor que no tiene qué abrir. */
      return bloque.archivo
        ? {
            tipo: 'archivo',
            id: bloque.id,
            archivoId: bloque.archivo.id,
            nombre: bloque.archivo.nombre,
            peso: formatoPeso(bloque.archivo.bytes),
          }
        : { tipo: 'parrafo', texto: '**Material no disponible**' }

    case 'enlace':
      return {
        tipo: 'enlace',
        url: dato('url'),
        titulo: dato('titulo') || dato('url'),
      }

    case 'video':
      return {
        tipo: 'video',
        url: dato('url'),
        titulo: dato('titulo') || 'Video de la lección',
      }

    default:
      /* Podcast: no tiene contenedor propio en el editor todavía. */
      return {
        tipo: 'enlace',
        url: dato('url'),
        titulo: dato('titulo') || 'Material audiovisual',
      }
  }
}

/** Cómo se llama en pantalla cada estado de entrega del backend. */
const ESTADO_ENTREGA: Record<string, EntregaEstado> = {
  pendiente: 'Pendiente',
  entregada: 'Entregada',
  tarde: 'Entregada',
  corregida: 'Corregida',
}

function armar(
  id: string,
  titulo: string,
  unidades: TemarioUnidad[],
  actividades: ActividadResumen[],
  anuncios: AnuncioResumen[],
  avance: Map<string, EstadoPropio>,
  /** «Bimestre», «Trimestre»…: el rótulo de cada unidad del temario. */
  periodo: string
): CursoDetalle {
  const plan: ItemPlan[] = []

  for (const unidad of unidades) {
    const modulo: Modulo = {
      id: unidad.id,
      numero: unidad.numero,
      titulo: unidad.titulo,
      lecciones: unidad.lecciones.map(
        (l): Leccion => ({
          id: l.id,
          titulo: l.titulo,
          estado: l.estado,
          unidad: `${periodo} ${unidad.numero} · ${unidad.titulo}`,
          /* El cuerpo lo trae `useLeccion` al abrirla. */
          contenido: [],
        })
      ),
    }
    plan.push({ tipo: 'modulo', modulo })

    /* Las actividades de la unidad van detrás de ella, que es el orden en que
       se cursan: se estudia el módulo y después se entrega. */
    for (const actividad of actividades.filter(a => a.unidadId === unidad.id)) {
      plan.push(aItem(actividad, avance.get(actividad.id)))
    }
    for (const anuncio of anuncios.filter(a => a.unidadId === unidad.id)) {
      plan.push({ tipo: 'anuncio', anuncio: aAnuncio(anuncio), unidadId: anuncio.unidadId })
    }
  }

  /* Las que no cuelgan de ninguna unidad —o las de un curso sin temario— se
     ponen al final, para que no desaparezcan del plan. */
  const conUnidad = new Set(unidades.map(u => u.id))
  for (const actividad of actividades) {
    if (!actividad.unidadId || !conUnidad.has(actividad.unidadId)) {
      plan.push(aItem(actividad, avance.get(actividad.id)))
    }
  }
  for (const anuncio of anuncios) {
    if (!anuncio.unidadId || !conUnidad.has(anuncio.unidadId)) {
      plan.push({ tipo: 'anuncio', anuncio: aAnuncio(anuncio), unidadId: anuncio.unidadId })
    }
  }

  const lecciones = unidades.flatMap(u => u.lecciones)
  const completadas = lecciones.filter(l => l.estado === 'completada').length

  return {
    id,
    titulo,
    progreso: lecciones.length ? Math.round((completadas / lecciones.length) * 100) : 0,
    plan,
  }
}

/** El texto de un aviso, en párrafos: el cuerpo llega como bloques abiertos. */
export function parrafosDeAnuncio(cuerpo: unknown[]): string[] {
  return cuerpo.flatMap(parte => {
    if (typeof parte === 'string') return [parte]
    if (parte && typeof parte === 'object' && 'texto' in parte) {
      const texto = (parte as { texto: unknown }).texto
      return typeof texto === 'string' ? [texto] : []
    }
    return []
  })
}

function aAnuncio(anuncio: AnuncioResumen): Anuncio {
  return {
    id: anuncio.id,
    titulo: anuncio.titulo,
    fecha: new Date(anuncio.publicadoEn ?? anuncio.creadoEn).toLocaleDateString('es-PE', {
      day: 'numeric',
      month: 'long',
    }),
    leido: anuncio.leido,
  }
}

function aItem(actividad: ActividadResumen, mio: EstadoPropio | undefined): ItemPlan {
  if (actividad.tipo === 'evaluacion') {
    return { tipo: 'evaluacion', evaluacion: aEvaluacion(actividad, mio), unidadId: actividad.unidadId }
  }
  return { tipo: 'entrega', entrega: aEntrega(actividad, mio), unidadId: actividad.unidadId }
}

/**
 * Cuándo se habilita, en la forma que se le explica al alumno.
 *
 * Es el único motivo real por el que una actividad queda "No habilitada": no
 * hay ningún prerrequisito de bimestre en el sistema, solo esta fecha, que
 * pone el propio docente al crearla.
 */
const mensajeSeHabilita = (abre: Date): string =>
  `Se habilita el ${abre.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })} a las ${abre.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' })}`

function aEntrega(actividad: ActividadResumen, mio: EstadoPropio | undefined): Entrega {
  const cierra = actividad.cierraEn ? new Date(actividad.cierraEn) : null
  const abre = actividad.abreEn ? new Date(actividad.abreEn) : null
  const ahora = new Date()
  const abierta = !abre || abre <= ahora
  const plazoVencido = Boolean(cierra && cierra < ahora)
  const fechaYHora = (fecha: Date) =>
    `${fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })} a las ${fecha.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' })}`

  return {
    id: actividad.id,
    tipo: actividad.tipo === 'tarea_calificada' ? 'Tarea calificada' : 'Tarea no calificada',
    titulo: actividad.titulo,
    tituloLargo: actividad.titulo,
    /* Vencido y nunca entregado no es "No habilitada" —eso es antes de abrir—
       ni "Pendiente" —eso invita a seguir intentando—: es un cierre sin
       vuelta atrás salvo que el docente mueva la fecha, y necesita su propio
       nombre para no confundirse con ninguno de los otros dos. */
    estado: mio?.calificada
      ? 'Corregida'
      : mio?.entregada
        ? 'Entregada'
        : !abierta
          ? 'No habilitada'
          : plazoVencido
            ? 'Sin entregar'
            : 'Pendiente',
    disponibilidad: !abierta
      ? mensajeSeHabilita(abre!)
      : plazoVencido
        ? `El plazo cerró el ${fechaYHora(cierra!)}`
        : cierra
          ? `Cierra el ${fechaYHora(cierra)}`
          : 'Sin fecha de cierre',
    /* Lo que se lee al abrirla —consigna y criterios— llega con el detalle:
       ver `conDetalle`. La tarjeta del temario no lo necesita. */
    consigna: [],
    criterios: [],
    minimoAprobacion: 11,
    cierraEn: actividad.cierraEn,
    intentosMax: 1,
    intentosUsados: 0,
  }
}

/** La entrega del temario completada con la consigna que llegó al abrirla. */
export function conDetalle(entrega: Entrega, actividad: Actividad): Entrega {
  const configuracion = configuracionDeTarea(actividad.consigna)
  return {
    ...entrega,
    consigna: [
      ...parrafosDeConsigna(actividad.consigna).map(texto => ({
        tipo: 'parrafo' as const,
        texto,
      })),
      /* El material que el docente adjuntó al crear la tarea: va al final del
         enunciado, en el mismo formato de bloque que un archivo de lección,
         para que el lector lo abra con la misma vista previa. */
      ...configuracion.archivos.map(archivo => ({
        tipo: 'archivo' as const,
        id: archivo.archivoId,
        archivoId: archivo.archivoId,
        nombre: archivo.nombre,
        peso: archivo.peso,
      })),
    ],
    criterios: criteriosConPeso(configuracion.criterios),
    intentosMax: configuracion.intentos,
  }
}

function criteriosConPeso(criterios: string[]) {
  if (criterios.length === 0) return []
  const base = Math.floor(100 / criterios.length)
  return criterios.map((titulo, indice) => ({
    titulo,
    descripcion: titulo,
    peso: indice === criterios.length - 1
      ? 100 - base * (criterios.length - 1)
      : base,
  }))
}

function configuracionDeTarea(
  consigna: unknown[]
): { criterios: string[]; intentos: number; archivos: { archivoId: string; nombre: string; peso: string }[] } {
  for (const parte of consigna) {
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) continue
    const configuracion = (parte as Record<string, unknown>).configuracion
    if (!configuracion || typeof configuracion !== 'object' || Array.isArray(configuracion)) continue
    const datos = configuracion as Record<string, unknown>
    const criterios = Array.isArray(datos.entregables)
      ? datos.entregables.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : []
    const archivos = Array.isArray(datos.archivos)
      ? datos.archivos.flatMap(valor => {
          if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return []
          const { archivoId, nombre, peso } = valor as Record<string, unknown>
          return typeof archivoId === 'string' && typeof nombre === 'string' && typeof peso === 'string'
            ? [{ archivoId, nombre, peso }]
            : []
        })
      : []
    const intentos = Number(datos.intentos)
    return {
      criterios,
      archivos,
      intentos: Number.isInteger(intentos) && intentos >= 1 ? Math.min(intentos, 10) : 1,
    }
  }
  return { criterios: [], intentos: 1, archivos: [] }
}

function aEvaluacion(actividad: ActividadResumen, mio: EstadoPropio | undefined): Evaluacion {
  const cierra = actividad.cierraEn ? new Date(actividad.cierraEn) : null
  const abre = actividad.abreEn ? new Date(actividad.abreEn) : null
  const ahora = new Date()
  const abierta = !abre || abre <= ahora
  const disponible = abierta && (!cierra || cierra >= ahora)

  return {
    id: actividad.id,
    titulo: actividad.titulo,
    tituloLargo: actividad.titulo,
    estado: mio?.calificada
      ? 'Aprobada'
      : mio?.entregada
        ? 'Rendida'
        : disponible
          ? 'Pendiente'
          : 'No habilitada',
    detalle: !abierta
      ? mensajeSeHabilita(abre!)
      : cierra
        ? `Disponible hasta el ${cierra.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}`
        : 'Disponible',
    nota: mio?.nota ?? null,
    intentosMax: mio?.intentosMax ?? 1,
    intentosUsados: mio?.intentosUsados ?? 0,
    disponible,
  }
}

/** Se mantiene el estado tal como lo nombra la pantalla. */
export { ESTADO_ENTREGA }
