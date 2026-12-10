import { useCallback } from 'react'
import { useHorario } from './contexto-horario'
/**
 * Puente entre la API y las formas que ya consumen los componentes.
 *
 * Se adapta en vez de reescribir las pantallas a propósito. Los componentes
 * están construidos alrededor de unas formas concretas —`Bloque`, `Actividad`,
 * `CursoRail`— y cambiarlas obligaría a tocar el diseño, que es justo lo que
 * no toca cambiar. Aquí se traduce lo que devuelve el backend a eso mismo, y
 * las pantallas no se enteran de que los datos dejaron de ser inventados.
 *
 * Lo que el backend todavía no sabe —el progreso de un curso, si hay clase en
 * vivo— se deja fuera en lugar de rellenarlo con un número bonito: un dato
 * falso mezclado con datos reales es peor que un hueco visible.
 */
import {
  api,
  autorDelUltimo,
  avanceDelCalendario,
  useAhora,
  useConsulta,
  useSesion,
  type BloqueVista,
  useMensajeria,
  type OpcionesMensajeria,
  formatoPeso,
  normalizarPausasSemanales,
  periodoVigente,
} from '@kooaly/api'
import { estiloDeCategoria,
  ESTILO_GENERICO, type CategoriaForo, type PostForo } from '../data/foro'
import type { Conversacion, Mensaje as MensajeChat, Persona } from '../data/mensajeria'
import { coloresBloque, type ColorBloque } from '../data/horario'
import { rutaCurso, rutaItem, type CursoRail } from '../data/cursos'
import type { NotasCurso } from '../data/notas'
import type { AsistenciaCurso } from '../data/horario'
import {
  HORAS_POR_VENCER,
  horasPara,
  porPrioridad,
  type Actividad,
  type ActividadEstado,
  type ActividadTipo,
} from '../data/actividades'

/** Minutos desde medianoche a partir de un "HH:MM:SS" de Postgres. */
function aMinutos(hora: string): number {
  const [h, m] = hora.split(':')
  return Number(h) * 60 + Number(m)
}

/** URL legible a partir del nombre del curso. */
export function slugDe(nombre: string): string {
  return (
    nombre
      .toLowerCase()
      .normalize('NFD')
      /* Los diacríticos van por punto de código y no por literal: escritos como
       carácter son invisibles en el editor y se pierden en cualquier copia. */
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  )
}

const COLORES = Object.keys(coloresBloque) as ColorBloque[]

/** Cada curso conserva su tinte en todos los días de la semana. */
function colorPorCurso(nombres: string[]): Map<string, ColorBloque> {
  const mapa = new Map<string, ColorBloque>()
  for (const [i, nombre] of nombres.entries()) {
    mapa.set(nombre, COLORES[i % COLORES.length])
  }
  return mapa
}

// ── Cuenta ──────────────────────────────────────────────────

export interface Cuenta {
  nombre: string
  apellido: string
  nombreCompleto: string
  iniciales: string
  email: string
  avatar: string | null
  tipoCuenta: string
}

/** La cuenta en sesión, en la forma que esperaban la cabecera y el perfil. */
export function useCuenta(): Cuenta {
  const { usuario } = useSesion()

  const nombre = usuario?.nombres ?? ''
  const apellido = usuario?.apellidos ?? ''
  const nombreCompleto = `${nombre} ${apellido}`.trim()

  return {
    nombre,
    apellido,
    nombreCompleto,
    iniciales:
      nombreCompleto
        .split(' ')
        .slice(0, 2)
        .map(p => p[0] ?? '')
        .join('')
        .toUpperCase() || '?',
    email: usuario?.email ?? '',
    avatar: usuario?.avatarUrl ?? null,
    tipoCuenta: 'Estudiante',
  }
}

/**
 * Ficha escolar: aula, sección, turno, tutor y apoderados.
 *
 * La administra el colegio, por eso la pantalla la enseña de solo lectura.
 */
export function useFicha() {
  const consulta = useConsulta(senal => api.miFicha(senal), [], {
    temas: ['personas', 'matricula'],
  })
  const ficha = consulta.datos

  return {
    ...consulta,
    colegio: {
      grado: ficha?.grado ?? '—',
      nivel: ficha?.nivel ?? '—',
      seccion: ficha?.seccion ?? '—',
      turno: ficha?.turno ?? '—',
      aula: ficha?.grado && ficha.seccion ? `${ficha.grado} ${ficha.seccion}` : '—',
      codigo: ficha?.codigo ?? '—',
      tutor: ficha?.tutor ?? 'Por asignar',
      nacimiento: ficha?.fechaNacimiento ?? 'No especificada',
      pais: 'Perú',
    },
    apoderados: (ficha?.apoderados ?? []).map((a, i) => ({
      id: `apo-${i}`,
      nombre: a.nombre,
      parentesco: a.parentesco,
      documento: '—',
      telefono: a.telefono ?? '—',
      email: a.email,
    })),
    hogar: {
      direccion: ficha?.apoderados[0]?.direccion ?? '',
      distrito: ficha?.apoderados[0]?.distrito ?? '',
      emergencia: ficha?.apoderados[0]?.telefono ?? '',
    },
  }
}

// ── Horario y cursos ────────────────────────────────────────

/**
 * El horario de la semana, y los cursos del alumno.
 *
 * Son dos preguntas distintas y por eso son dos consultas. El horario dice
 * *cuándo* se dicta cada cosa; los cursos dicen *qué* lleva el alumno y quién
 * se lo dicta, y eso sale de su matrícula.
 *
 * Antes los cursos se derivaban del horario, y un curso recién asignado —que
 * todavía no tiene bloques en el calendario— no existía para el alumno aunque
 * administración ya se lo hubiera puesto.
 */
export function useHorarioRemoto() {
  const consulta = useConsulta(senal => api.miHorario(senal), [], {
    temas: ['programacion'],
  })
  const mios = useConsulta(senal => api.misCursos(senal), [], {
    temas: ['programacion', 'matricula', 'curriculo'],
  })

  const bloquesApi: BloqueVista[] = consulta.datos ?? []
  const asignados = mios.datos ?? []

  /* Los tintes se reparten sobre los cursos del alumno, que es la lista
     estable: el horario puede no tener todavía alguno de ellos. */
  const nombres = asignados.map(a => a.curso).sort()
  const tintes = colorPorCurso(nombres)

  const bloques = normalizarPausasSemanales(
    bloquesApi.map(b => ({
    id: b.id,
    titulo:
      b.cursoNombre ??
      (b.tipo === 'receso' ? 'Receso' : b.tipo === 'almuerzo' ? 'Almuerzo' : 'Clase'),
    asignacionId: b.asignacionId ?? undefined,
    profesor: b.docenteNombres ?? undefined,
    modalidad: b.modalidad,
    /* La base guarda 1 = lunes y el calendario espera 0 = lunes. */
    dia: b.diaSemana - 1,
    inicio: aMinutos(b.horaInicio),
    fin: aMinutos(b.horaFin),
    color: b.cursoNombre ? tintes.get(b.cursoNombre) : undefined,
    tipo: b.tipo === 'clase' ? 'clase' : (b.tipo as 'receso' | 'almuerzo'),
    })),
  )

  const cursos: CursoRail[] = asignados.map(a => ({
    id: a.id,
    titulo: a.curso,
    area: a.area,
    profesor: a.docente,
  }))

  return {
    ...consulta,
    bloques,
    cursos,
    /** Las asignaciones tal como vienen: quien necesita más que el rail las lee de acá. */
    asignaciones: asignados,
    cargandoAsignaciones: mios.cargando,
    errorAsignaciones: mios.error,
    cargando: consulta.cargando || mios.cargando,
    refrescando: consulta.refrescando || mios.refrescando,
    error: consulta.error ?? mios.error,
    recargar: () => {
      consulta.recargar()
      mios.recargar()
    },
  }
}

export { useHorario } from './contexto-horario'

// ── Actividades ─────────────────────────────────────────────

const TIPO: Record<string, ActividadTipo> = {
  tarea_calificada: 'Tarea calificada',
  tarea_libre: 'Tarea no calificada',
  evaluacion: 'Evaluación',
  foro: 'Tarea no calificada',
}

/**
 * Estado de la actividad tal como lo pinta la tarjeta.
 *
 * Lo primero que se mira es si ya la hizo: marcar en rojo algo entregado a
 * tiempo sería mentirle al alumno, y antes pasaba justo eso —lo entregado se
 * pintaba como «Programado», que es lo que todavía no abrió—.
 *
 * Una evaluación rendida llega acá igual que una tarea entregada: al cerrar el
 * intento el servidor deja la entrega, así que las dos cosas se cuentan con la
 * misma regla.
 */
function estadoDe(
  a: {
    abreEn: string | null
    cierraEn: string | null
    entregada: boolean
    estadoEntrega: string | null
    nota: number | null
  },
  ahora: Date
): ActividadEstado {
  if (a.estadoEntrega === 'corregida' || a.nota !== null) return 'Calificado'
  if (a.entregada) return 'Entregado'

  if (a.abreEn && new Date(a.abreEn) > ahora) return 'Programado'
  if (a.cierraEn && new Date(a.cierraEn) < ahora) return 'Sin entregar'

  /* Abierta y sin entregar: lo que la separa de «Pendiente» es cuánto queda.
     Es la que el panel levanta arriba de todo. */
  if (a.cierraEn && horasPara(a.cierraEn, ahora) <= HORAS_POR_VENCER) {
    return 'Por vencer'
  }
  return 'Pendiente'
}

/**
 * Lo que el alumno tiene entre manos, ya ordenado por urgencia.
 *
 * El orden lo decide `porPrioridad` y no la consulta: el backend devuelve por
 * fecha de cierre, que no es lo mismo —una tarea que cierra mañana y ya está
 * entregada no tiene por qué ir antes que una de la semana que viene sin
 * hacer—.
 */
export function useActividades() {
  const ahora = useAhora()
  const consulta = useConsulta(senal => api.misPendientes(senal), [], {
    temas: ['actividades', 'entregas', 'calificacion'],
  })

  const actividades: Actividad[] = porPrioridad(
    (consulta.datos ?? []).map(a => ({
      id: a.actividadId,
      tipo: TIPO[a.tipo] ?? 'Tarea calificada',
      titulo: a.titulo,
      curso: a.cursoNombre,
      asignacionId: a.asignacionId,
      vence: a.cierraEn ?? '',
      abre: a.abreEn ?? undefined,
      estado: estadoDe(a, ahora),
      ruta: rutaItem(
        a.asignacionId,
        a.tipo === 'evaluacion' ? 'evaluacion' : 'tarea',
        a.actividadId
      ),
      nota: a.nota,
    }))
  )

  return { ...consulta, actividades }
}

/**
 * Los cursos del inicio, con progreso y estado.
 *
 * Ni uno ni otro existen como campo en el backend, así que se derivan de datos
 * que sí existen: el progreso es la proporción de actividades ya entregadas, y
 * el estado sale del horario —si hay clase ahora mismo, si queda alguna esta
 * semana—. Derivarlos es honesto; inventar un 75 % fijo, no.
 */
export function useCursosInicio() {
  const ahora = useAhora()
  const horario = useHorario()
  /* El año lectivo no tiene evento propio: sus fechas las fija el colegio
     antes de empezar y no se mueven a mitad de curso, así que esta consulta
     no se entera de ningún tema y se queda con lo que leyó al entrar. */
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })

  /* La tarjeta mide el tiempo de cursada: del primer periodo al cierre del
     último. No confunde el fin administrativo del año con el último bimestre. */
  const { porcentaje: avanceAnio, finalizado: anioTerminado } = avanceDelCalendario(
    anio.datos?.anio,
    anio.datos?.periodos ?? [],
    ahora,
  )

  /* Las clases que los docentes abrieron con su reunión de Meet. Se releen
     cuando un docente crea una (`programacion.clase_en_vivo_creada`), así el
     botón «Unirte» se habilita sin recargar. */
  const clases = useConsulta(senal => api.clasesEnVivo(senal), [], { temas: ['programacion'] })

  const cursos = horario.cursos.map((curso, i) => {
    const bloques = horario.bloques.filter(b => b.asignacionId === curso.id)

    /* «En vivo» es que el docente esté dando la clase ahora: la que abrió
       con su reunión de Meet y que dura mientras él está dentro. Que el
       bloque del horario esté ocurriendo no basta —puede no haberla abierto—:
       la tarjeta se encendía con un botón que no llevaba a ninguna parte. */
    const abierta = clases.datos?.find(
      c =>
        c.asignacionId === curso.id &&
        new Date(c.iniciaEn).getTime() <= ahora.getTime() &&
        ahora.getTime() < new Date(c.terminaEn).getTime()
    )
    const enVivo = abierta
      ? { franja: `Desde las ${horaDe(abierta.iniciaEn)}`, url: abierta.meetUrl }
      : null
    const primero = [...bloques].sort(
      (a, b) => (a.dia ?? 0) - (b.dia ?? 0) || a.inicio - b.inicio
    )[0]

    return {
      id: curso.id,
      titulo: curso.titulo,
      area: curso.area,
      profesor: curso.profesor,
      descripcion: `${bloques.length} horas semanales · ${curso.profesor}`,
      progreso: avanceAnio,
      /* «Terminado» es que se acabó el año lectivo, no que no queden clases
         esta semana: con lo segundo, todo el catálogo se daba por terminado
         cada viernes por la tarde. */
      estado: enVivo
        ? ('En Vivo' as const)
        : anioTerminado
          ? ('Terminado' as const)
          : ('Próxima' as const),
      horario: primero
        ? `${DIAS_CORTOS[primero.dia ?? 0]}, ${etiquetaMinutos(primero.inicio)}`
        : 'Sin horario',
      inscripcion: i + 1,
      anio: ahora.getFullYear(),
      enVivo,
    }
  })

  return {
    cursos,
    cargando: horario.cargando || anio.cargando,
    refrescando: horario.refrescando || anio.refrescando,
    error: horario.error ?? anio.error,
    recargar: horario.recargar,
  }
}

const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** «14:05» de una fecha ISO, en la hora del navegador. */
const horaDe = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })

function etiquetaMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * La dirección del curso a partir de su nombre.
 *
 * Para las pantallas cuyos datos vienen del backend solo con el nombre del
 * curso —libreta, asistencia—: el enlace a la clase necesita la asignación, y
 * esta se busca entre los cursos del propio alumno. Sin coincidencia lleva al
 * inicio, que es mejor que un enlace roto.
 */
export function useRutaDeCurso(): (nombreCurso: string) => string {
  const { asignaciones } = useHorario()
  return useCallback(
    nombreCurso => {
      const curso = asignaciones.find(c => c.curso === nombreCurso)
      return curso ? rutaCurso(curso.id) : '/home'
    },
    [asignaciones]
  )
}

// ── Notas ───────────────────────────────────────────────────

export interface NotaCurso {
  curso: string
  slug: string
  nota: number
  logro: string
}

/**
 * La libreta del bimestre.
 *
 * Se pide primero el año activo porque la nota está siempre referida a un
 * periodo: sin decir cuál, la pregunta «qué nota tengo» no tiene respuesta.
 */
export function useNotas(periodoId?: string) {
  const { actor } = useSesion()
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })

  const periodos = anio.datos?.periodos ?? []
  /* Por defecto, el bimestre vigente hoy —el mismo criterio que ya usa
     portal-profesores—, para que los dos portales miren el mismo periodo
     mientras uno está en curso. `periodoId` sigue ganando si se pasa a mano. */
  const elegido = periodoId ?? periodoVigente(periodos)?.id

  const libreta = useConsulta(
    senal =>
      actor?.alumnoId && elegido
        ? api.libreta(actor.alumnoId, elegido, senal)
        : Promise.resolve([]),
    [actor?.alumnoId, elegido],
    { temas: ['calificacion'] }
  )

  const notas: NotaCurso[] = (libreta.datos ?? []).map(n => ({
    curso: n.cursoNombre,
    slug: slugDe(n.cursoNombre),
    nota: n.nota,
    logro: n.logro,
  }))

  return {
    notas,
    periodos,
    periodoActivo: elegido,
    cargando: anio.cargando || libreta.cargando,
    refrescando: anio.refrescando || libreta.refrescando,
    error: anio.error ?? libreta.error,
    recargar: libreta.recargar,
  }
}

/**
 * La libreta con su desglose por competencias y criterios.
 *
 * Se traduce a la forma `NotasCurso` que ya consume la pantalla, incluido el
 * `slug` del curso, que es con lo que enlaza a la clase.
 */
export function useNotasDetalle(periodoId?: string) {
  const { actor } = useSesion()
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })

  const periodos = anio.datos?.periodos ?? []
  const elegido = periodoId ?? periodoVigente(periodos)?.id

  const detalle = useConsulta(
    senal =>
      actor?.alumnoId && elegido
        ? api.detalleNotas(actor.alumnoId, elegido, senal)
        : Promise.resolve([]),
    [actor?.alumnoId, elegido],
    { temas: ['calificacion'] }
  )

  const cursos: NotasCurso[] = (detalle.datos ?? []).map(c => ({
    slug: slugDe(c.cursoNombre),
    curso: c.cursoNombre,
    area: c.areaNombre,
    competencias: c.competencias.map(k => ({
      id: k.id,
      label: k.descripcion,
      /* El docente decidió que las tareas calificadas cuenten: llegan como un
         bloque más, el que explica esa parte del promedio. */
      tareas: k.tareas === true,
      criterios: k.criterios.map(cr => ({
        id: cr.id,
        label: cr.descripcion,
        nota: cr.nota,
        calificadoEn: cr.calificadoEn ?? null,
      })),
    })),
  }))

  return {
    cursos,
    periodos,
    periodoActivo: elegido,
    cargando: anio.cargando || detalle.cargando,
    refrescando: anio.refrescando || detalle.refrescando,
    error: anio.error ?? detalle.error,
    recargar: detalle.recargar,
  }
}

// ── Asistencia ──────────────────────────────────────────────

/**
 * Asistencia del mes en curso, repartida por curso.
 *
 * El rango va del día 1 a hoy y no al fin de mes: contar clases que todavía
 * no se han dictado como ausencias hundiría el porcentaje al empezar el mes.
 */
export function useAsistencia() {
  const { actor } = useSesion()
  const hoy = useAhora()
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().slice(0, 10)
  const hasta = hoy.toISOString().slice(0, 10)

  const consulta = useConsulta(
    senal =>
      actor?.alumnoId
        ? api.asistenciaPorCurso(actor.alumnoId, desde, hasta, senal)
        : Promise.resolve([]),
    [actor?.alumnoId, desde, hasta],
    { temas: ['asistencia'] }
  )

  const cursos: AsistenciaCurso[] = (consulta.datos ?? []).map(c => ({
    slug: slugDe(c.curso),
    curso: c.curso,
    clases: c.clases,
    presentes: c.presentes,
    tardanzas: c.tardanzas,
    faltas: c.faltas,
  }))

  return { ...consulta, cursos }
}

/**
 * El mes día por día: qué pasó en cada jornada con clase.
 *
 * Consulta aparte de `useAsistencia` y no un campo más suyo porque responden
 * a preguntas distintas: aquella cuenta clases —una jornada tiene varias— y
 * esta cuenta días. Mezclarlas obligaría a elegir un denominador y el otro
 * quedaría mal contado.
 *
 * El rango es el mismo: del día 1 a hoy, sin contar las jornadas que todavía
 * no llegaron.
 */
export function useDiasAsistencia() {
  const { actor } = useSesion()
  const hoy = useAhora()
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().slice(0, 10)
  const hasta = hoy.toISOString().slice(0, 10)

  const consulta = useConsulta(
    senal =>
      actor?.alumnoId
        ? api.diasDeAsistencia(actor.alumnoId, desde, hasta, senal)
        : Promise.resolve([]),
    [actor?.alumnoId, desde, hasta],
    { temas: ['asistencia'] }
  )

  return { ...consulta, dias: consulta.datos ?? [] }
}

// ── Avisos ──────────────────────────────────────────────────

export function useNotificaciones() {
  const consulta = useConsulta(senal => api.notificaciones(undefined, senal), [])
  return { ...consulta, avisos: consulta.datos?.datos ?? [] }
}

export function useSinLeer() {
  const consulta = useConsulta(senal => api.sinLeer(senal), [])
  return consulta.datos?.total ?? 0
}

// ── Mensajería ──────────────────────────────────────────────

/**
 * La mensajería, traducida a las formas que ya pinta la pantalla.
 *
 * El grueso del trabajo —lista, hilo abierto, envío optimista, silenciar,
 * archivar— vive en `@kooaly/api` porque es idéntico en los cuatro portales.
 * Aquí solo se adapta la forma.
 */
export function useChat(opciones?: OpcionesMensajeria) {
  const m = useMensajeria(opciones)

  const conversaciones: Conversacion[] = m.chats.map(c => {
    const otro = c.participantes.find(p => p.usuarioId !== m.miId)
    return {
      id: c.id,
      nombre: c.titulo,
      avatar: otro?.avatarUrl ?? undefined,
      esGrupo: c.tipo === 'grupo',
      participantes: c.participantes.map(p => p.usuarioId),
      personaId: otro?.usuarioId,
      hora: c.ultimoMensajeEn ? horaCorta(c.ultimoMensajeEn) : '',
      /* Solo el hilo abierto trae mensajes; los demás se pintan con el
         adelanto que ya viene en el resumen. */
      mensajes: c.id === m.activaId ? mensajesDelHilo(m) : [],
      escribiendo: [],
      noLeidos: c.sinLeer || undefined,
      silenciada: c.silenciada,
      ultimoTexto: c.ultimoMensaje ?? undefined,
      ultimoAutor: autorDelUltimo(c, m.miId) ?? undefined,
      ultimoAdjunto: c.ultimoAdjunto ?? undefined,
    }
  })

  const gente: Persona[] = (m.activa?.participantes ?? []).map(p => ({
    id: p.usuarioId,
    nombre: p.nombre,
    usuario: p.nombre,
    correo: '',
    rol: 'profesor' as const,
    avatar: p.avatarUrl ?? undefined,
    online: false,
  }))

  const directorio: Persona[] = m.contactos.map(c => ({
    id: c.usuarioId,
    nombre: c.nombre,
    usuario: c.relacion,
    correo: c.email,
    rol: 'profesor' as const,
    avatar: c.avatarUrl ?? undefined,
    online: false,
  }))

  /* Se devuelve la conversación ya traducida y no el resumen crudo: la
     pantalla trabaja con `Conversacion`, y dejar que conviva con la forma del
     servidor obliga a recordar cuál es cuál en cada uso. */
  const activa = conversaciones.find(c => c.id === m.activaId) ?? null

  return { ...m, conversaciones, activa, gente, directorio }
}

/** Los mensajes del hilo abierto, en la forma de la burbuja. */
function mensajesDelHilo(m: ReturnType<typeof useMensajeria>): MensajeChat[] {
  let diaAnterior = ''

  return m.mensajes.map(x => {
    const fecha = new Date(x.enviadoEn)
    const dia = fecha.toDateString()
    /* El separador de fecha se pone solo cuando cambia el día, que es como se
       lee un chat: no una etiqueta por mensaje. */
    const divisor = dia === diaAnterior ? undefined : etiquetaDia(fecha)
    diaAnterior = dia

    return {
      id: x.id,
      autorId: x.mio ? 'yo' : x.autorId,
      hora: horaCorta(x.enviadoEn),
      divisor,
      /* Sin texto si solo se adjuntó un archivo: la burbuja se salta el
         párrafo en vez de pintar uno vacío. */
      texto: x.cuerpo || undefined,
      adjuntos: x.adjuntos.length
        ? x.adjuntos.map(a => ({
            /* El identificador del archivo es el de la ficha: es lo que hace
               falta para descargarlo al pulsarlo. */
            id: a.id,
            nombre: a.nombre,
            peso: formatoPeso(a.bytes),
          }))
        : undefined,
    }
  })
}

const horaCorta = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

function etiquetaDia(fecha: Date): string {
  const hoy = new Date()
  const ayer = new Date(hoy)
  ayer.setDate(hoy.getDate() - 1)

  if (fecha.toDateString() === hoy.toDateString()) return 'Hoy'
  if (fecha.toDateString() === ayer.toDateString()) return 'Ayer'
  return fecha.toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
  })
}

// ── Foro ────────────────────────────────────────────────────

/**
 * Las categorías del foro, con el glifo y el pastel que les toca en pantalla.
 *
 * Salen del backend: son las que el colegio tiene dadas de alta, y son las
 * únicas con las que se puede etiquetar un hilo. Antes el filtro se pintaba
 * con un catálogo escrito a mano en el portal, así que ofrecía materias que no
 * existían y publicaba con identificadores que el servidor no reconocía.
 */
export function useCategoriasForo() {
  const consulta = useConsulta(senal => api.categoriasForo(senal), [], {
    temas: ['comunidad'],
  })

  /* El color de una materia sale de su lugar entre las materias, así dos
     nunca lo comparten: se cuenta aparte en cada grupo. */
  const porGrupo = { materia: 0, tipo: 0 }
  const categorias: CategoriaForo[] = (consulta.datos ?? []).map(c => ({
    id: c.id,
    nombre: c.nombre,
    grupo: c.grupo,
    ...estiloDeCategoria(c.nombre, c.grupo, porGrupo[c.grupo]++),
  }))

  return {
    ...consulta,
    categorias,
    materias: categorias.filter(c => c.grupo === 'materia'),
    tipos: categorias.filter(c => c.grupo === 'tipo'),
    /** Los identificadores que espera el servidor, a partir de los nombres. */
    idsDe: (nombres: string[]) =>
      categorias.filter(c => nombres.includes(c.nombre)).map(c => c.id),
    /** El estilo de una categoría por su nombre, que es lo que traen los hilos. */
    estiloDe: (nombre: string) => categorias.find(c => c.nombre === nombre) ?? ESTILO_GENERICO,
  }
}

/** Antigüedad legible: «hace 3 h», «hace 2 d». */
export function hace(iso: string, ahora: Date): string {
  const minutos = Math.round((ahora.getTime() - new Date(iso).getTime()) / 60000)
  if (minutos < 1) return 'recién'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.round(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.round(horas / 24)
  if (dias < 30) return `hace ${dias} d`
  return new Date(iso).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'short',
  })
}

/**
 * El aula (o las aulas) desde la que se puede ver el foro.
 *
 * Sin matrícula o tutoría activa da una lista vacía —no es un error, el
 * foro simplemente no tiene nada que mostrar—; con más de una (solo le pasa
 * a un docente tutor de varias secciones) la pantalla ofrece un selector.
 */
export function useMiAulaForo() {
  const consulta = useConsulta(senal => api.miAulaForo(senal), [], {
    temas: ['comunidad', 'matricula'],
  })
  return { ...consulta, aulas: consulta.datos ?? [] }
}

/** El listado del foro. */
export function useForo(orden: 'reciente' | 'votados' = 'reciente', aulaId?: string) {
  const ahora = useAhora()
  const consulta = useConsulta(
    senal => api.posts({ orden, aulaId }, senal),
    [orden, aulaId],
    { temas: ['comunidad'] }
  )

  const posts: PostForo[] = (consulta.datos ?? []).map((p, i) => ({
    id: p.id,
    autor: p.autorNombre,
    docente: p.autorEsDocente,
    hace: hace(p.creadoEn, ahora),
    titulo: p.titulo,
    /* Los nombres tal como vienen: es lo que la base tiene declarado único
       y con lo que las pantallas filtran y buscan el estilo. */
    categorias: p.categorias,
    cuerpo: p.cuerpo,
    votos: p.votos,
    /* El listado no trae los cuerpos de las respuestas —serían kilobytes por
       hilo para pintar un número—, así que se rellena con marcadores cuya
       única función es que `respuestas.length` diga la verdad. */
    respuestas: Array.from({ length: p.respuestas }, (_, k) => ({
      id: `${p.id}-r${k}`,
      autor: '',
      hace: '',
      cuerpo: '',
      votos: 0,
    })),
    publicado: (consulta.datos?.length ?? 0) - i,
    votado: p.votado,
    fijado: p.fijado,
    puedoModerar: p.puedoModerar,
  }))

  return { ...consulta, posts }
}

/** Un hilo con sus respuestas. */
export function usePost(postId: string) {
  const ahora = useAhora()
  const consulta = useConsulta(
    senal => (postId ? api.post(postId, senal) : Promise.resolve(null)),
    [postId],
    { temas: ['comunidad'] }
  )

  const d = consulta.datos
  const post: PostForo | null = d
    ? {
        id: d.id,
        autor: d.autorNombre,
        docente: d.autorEsDocente,
        hace: hace(d.creadoEn, ahora),
        titulo: d.titulo,
        categorias: d.categorias,
        cuerpo: d.cuerpo,
        votos: d.votos,
        respuestas: d.hilo.map(r => ({
          id: r.id,
          autor: r.autorNombre,
          docente: r.autorEsDocente,
          hace: hace(r.creadoEn, ahora),
          cuerpo: r.cuerpo,
          votos: r.votos,
          votado: r.votado,
          respondeAId: r.respondeAId,
        })),
        publicado: 0,
        votado: d.votado,
        fijado: d.fijado,
        puedoModerar: d.puedoModerar,
      }
    : null

  return { ...consulta, post }
}

/** Acciones del foro: votar, publicar y responder. */
export function useAccionesForo() {
  const votar = useCallback((tipo: 'post' | 'respuesta', id: string) => api.votar(tipo, id, 1), [])
  const publicar = useCallback(
    (datos: { titulo: string; cuerpo: string; categoriaIds?: string[]; aulaId?: string }) =>
      api.publicarPost(datos),
    []
  )
  /* Sin `respondeAId` contesta al tema; con él, a esa respuesta del hilo. */
  const responder = useCallback(
    (postId: string, cuerpo: string, respondeAId?: string) =>
      api.responderPost(postId, cuerpo, respondeAId),
    []
  )
  /* Moderación: el servidor solo se la permite al tutor del aula. */
  const fijar = useCallback((postId: string, fijado: boolean) => api.fijarPost(postId, fijado), [])
  const eliminarPost = useCallback((postId: string) => api.eliminarPost(postId), [])
  const eliminarRespuesta = useCallback((id: string) => api.eliminarRespuesta(id), [])
  return { votar, publicar, responder, fijar, eliminarPost, eliminarRespuesta }
}
