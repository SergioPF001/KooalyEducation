import { useCallback, useMemo, useState } from 'react'
/**
 * Puente entre la API y las formas que ya consumen las pantallas del panel.
 *
 * Mismo criterio que en los otros tres portales: se adapta lo que devuelve el
 * backend en vez de reescribir el diseño.
 */
import { coloresBloque, type Bloque, type ColorBloque } from '../data/horario'
import { PARENTESCOS } from '../data/cuentas'
import {
  api,
  esAdminCompleto,
  esSuperAdmin,
  mensajeAmable,
  MODULOS_ADMIN,
  periodoVigente,
  textoDeConsigna,
  useAccion,
  useAhora,
  useConsulta,
  useSesion,
  type AccesoAdministrativo,
  type CambiosAjustesCobro,
  type CambiosDeCuenta,
  type CandidatoAdministracion,
  type ModuloAdmin,
  type FilaNomina,
  type PapelCuenta,
  type Parentesco,
  type TipoDocumento,
} from '@kooaly/api'

export function useCuenta() {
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
    tipoCuenta: tipoDeCuenta(usuario),
  }
}

/**
 * Qué clase de cuenta de administración es, según sus roles de verdad: la de
 * dirección —la única que reparte accesos—, la de administración completa, o
 * una con algunos módulos delegados, que se nombran.
 */
function tipoDeCuenta(
  usuario: { roles: string[]; superAdmin: boolean } | null
): string {
  if (!usuario) return 'Administración'
  if (esSuperAdmin(usuario)) return 'Dirección del colegio'
  if (esAdminCompleto(usuario.roles)) return 'Administración'
  const modulos = MODULOS_ADMIN.filter(m => usuario.roles.includes(`admin_${m.clave}`)).map(
    m => m.nombre
  )
  return modulos.length > 0 ? `Administración · ${modulos.join(', ')}` : 'Administración'
}

/** Soles, tal como los rotula el colegio. */
export const soles = (monto: number) =>
  `S/ ${monto.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`

/**
 * Variación entre dos meses.
 *
 * Sin mes anterior no hay variación: se devuelve «Sin comparación» en lugar de
 * un 0 % que diría que el mes fue igual, que es otra cosa.
 */
function variacion(actual: number, anterior: number) {
  if (anterior === 0) {
    return {
      delta: actual === 0 ? 'Sin cobros' : 'Sin comparación',
      tendencia: 'igual' as const,
    }
  }

  const pct = ((actual - anterior) / anterior) * 100
  return {
    delta: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
    tendencia:
      pct > 0.05 ? ('sube' as const) : pct < -0.05 ? ('baja' as const) : ('igual' as const),
  }
}

/** Los indicadores de tesorería del tablero. */
export function useTablero() {
  const consulta = useConsulta(senal => api.tablero(senal), [], {
    temas: ['tesoreria', 'matricula', 'personas', 'asistencia'],
  })
  const t = consulta.datos

  const recaudado = t?.recaudacionMes ?? 0
  const anterior = t?.recaudacionMesAnterior ?? 0
  const porCobrar = t?.porCobrar ?? 0
  const v = variacion(recaudado, anterior)
  /* Sin nada cobrado ni por cobrar la tasa no existe: el servidor manda 0 y
     enseñar «0.0%» diría que el colegio no cobra lo que factura, cuando lo
     que pasa es que todavía no facturó nada. */
  const hayFacturado = recaudado + porCobrar > 0

  return {
    ...consulta,
    tablero: t,
    kpis: [
      {
        label: 'Recaudado del mes',
        valor: soles(recaudado),
        vs:
          anterior > 0
            ? `vs ${soles(anterior)} mes anterior`
            : recaudado > 0
              ? 'Sin cobros el mes anterior'
              : 'Todavía no se registró ningún pago',
        delta: v.delta,
        tendencia: v.tendencia,
        buena: v.tendencia !== 'baja',
      },
      {
        label: 'Por cobrar',
        valor: soles(porCobrar),
        vs: porCobrar > 0 ? 'Saldo pendiente de todas las matrículas' : 'Ninguna matrícula debe nada',
        delta: '',
        tendencia: 'igual' as const,
        buena: true,
      },
      {
        label: 'Pagos vencidos',
        valor: soles(t?.vencido ?? 0),
        vs: (t?.vencido ?? 0) > 0 ? 'Cargos pasados de su fecha' : 'Ningún cargo vencido',
        delta: '',
        tendencia: 'igual' as const,
        /* Vencido siempre es mala noticia, haya subido o bajado. */
        buena: (t?.vencido ?? 0) === 0,
      },
      {
        label: 'Tasa de cobranza',
        valor: hayFacturado ? `${(t?.tasaCobranza ?? 0).toFixed(1)}%` : '—',
        vs: hayFacturado ? 'Recaudado sobre lo facturado' : 'Todavía no hay nada facturado',
        delta: '',
        tendencia: 'igual' as const,
        buena: (t?.tasaCobranza ?? 0) >= 85,
      },
      {
        label: 'Pensión promedio',
        valor: soles(t?.pensionPromedio ?? 0),
        /* Sale del catálogo de conceptos, no de lo cobrado: por eso tiene
           cifra aunque todavía no haya entrado ningún pago. */
        vs: 'Precio de los conceptos mensuales',
        delta: '',
        tendencia: 'igual' as const,
        buena: true,
      },
    ],
  }
}

/**
 * Las cuentas por rol que enseña el tablero.
 *
 * Tres llamadas y no una: cada rol tiene su propia consulta en el backend y
 * unirlas obligaría a devolver un campo `meta` genérico que no serviría para
 * ninguno de los tres.
 */
export function useDirectorio() {
  const alumnos = useConsulta(senal => api.directorio('alumno', 5, senal), [], {
    temas: ['matricula', 'personas'],
  })
  const docentes = useConsulta(senal => api.directorio('docente', 5, senal), [], {
    temas: ['personas'],
  })
  const apoderados = useConsulta(senal => api.directorio('apoderado', 5, senal), [], {
    temas: ['personas'],
  })

  const grupos = [
    {
      rol: 'Alumnos',
      href: '/alumnos',
      total: (alumnos.datos?.total ?? 0).toLocaleString('es-PE'),
      resumen: 'matriculados',
      delta: '',
      metaLabel: 'Aula',
      cuentas: alumnos.datos?.cuentas ?? [],
    },
    {
      rol: 'Profesores',
      href: '/profesores',
      total: (docentes.datos?.total ?? 0).toLocaleString('es-PE'),
      resumen: 'en planilla',
      delta: '',
      metaLabel: 'Especialidad',
      cuentas: docentes.datos?.cuentas ?? [],
    },
    {
      rol: 'Padres',
      href: '/padres',
      total: (apoderados.datos?.total ?? 0).toLocaleString('es-PE'),
      resumen: 'apoderados',
      delta: '',
      metaLabel: 'Pupilos',
      cuentas: apoderados.datos?.cuentas ?? [],
    },
  ]

  return {
    grupos,
    cargando: alumnos.cargando || docentes.cargando || apoderados.cargando,
    refrescando:
      alumnos.refrescando || docentes.refrescando || apoderados.refrescando,
    error: alumnos.error ?? docentes.error ?? apoderados.error,
    recargar: alumnos.recargar,
  }
}

/** Las aulas del año activo, con su ocupación. */
export function useAulas() {
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const anioId = anio.datos?.anio.id

  const aulas = useConsulta(
    senal => (anioId ? api.aulas(anioId, senal) : Promise.resolve([])),
    [anioId],
    { temas: ['matricula', 'programacion'] }
  )

  return {
    aulas: aulas.datos ?? [],
    /* Igual que en `useAulasPanel`: sin año todavía no se sabe nada. */
    cargando: anio.cargando || aulas.cargando || !anioId,
    refrescando: anio.refrescando || aulas.refrescando,
    error: anio.error ?? aulas.error,
    recargar: aulas.recargar,
  }
}

/** La nómina de un aula. */
export function useNomina(aulaId: string | undefined) {
  return useConsulta(
    senal => (aulaId ? api.nomina(aulaId, senal) : Promise.resolve([])),
    [aulaId],
    { temas: ['matricula', 'personas'] }
  )
}

export function useAnioActivo(): number {
  const consulta = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const ahora = useAhora()
  return consulta.datos?.anio.anio ?? ahora.getFullYear()
}

// ── Aulas, cursos y matrícula ───────────────────────────────

/**
 * Las aulas en la forma que pintan las tarjetas del panel.
 *
 * El nombre se arma con grado y letra porque así lo nombra el colegio; en la
 * base son dos columnas, y juntarlas en el servidor obligaría a separarlas de
 * nuevo en cualquier pantalla que ordene por grado.
 */
export interface AulaPanel {
  id: string
  nombre: string
  nivel: NivelPanel
  turno: TurnoPanel
  tutor: string
  /** Los cursos que se dictan aquí; salen de las asignaciones. */
  cursos: string[]
  /** El mismo dato con su docente, para cuando hace falta saber quién dicta. */
  docentes: { curso: string; docente: string }[]
  alumnos: number
  cupo: number
  ciclo: string
  /** Los que arman el nombre y el ciclo; son los que edita la ficha. */
  gradoId: string
  letra: string
  anioLectivoId: string
  /** Si recibe matrículas nuevas; la cierra administración a mano. */
  matriculaAbierta: boolean
  novedad?: 'Matrícula abierta' | 'Últimos cupos' | 'Sin cupos' | 'Matrícula cerrada'
}

export type NivelPanel = 'Inicial' | 'Primaria' | 'Secundaria'
export type TurnoPanel = 'Mañana' | 'Tarde'

/** Cuán llena está el aula, dicho en los términos de la tarjeta. */
function novedadDe(matriculados: number, cupo: number, abierta = true) {
  /* Cerrada a mano manda: no recibe a nadie aunque le sobren lugares. */
  if (!abierta) return 'Matrícula cerrada' as const
  if (matriculados >= cupo) return 'Sin cupos' as const
  if (cupo - matriculados <= 3) return 'Últimos cupos' as const
  return 'Matrícula abierta' as const
}

export function useAulasPanel() {
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const anioId = anio.datos?.anio.id

  const aulas = useConsulta(
    senal => (anioId ? api.aulas(anioId, senal) : Promise.resolve([])),
    [anioId],
    { temas: ['matricula', 'programacion'] }
  )

  /*
   * Los cursos de cada aula salen de sus asignaciones, no del catálogo.
   *
   * Antes se tomaban los cursos cuyo grado coincidía de nombre con el del
   * aula, y eso mentía por partida doble: un curso de 5.º B aparecía también
   * en 5.º A, y uno del catálogo que nadie dictaba aparecía en las dos. La
   * asignación es lo único que ata curso, aula y docente.
   *
   * Una consulta por aula y en paralelo: un colegio tiene decenas de aulas,
   * no miles, y a cambio cada una trae lo suyo de verdad. El servidor las
   * cachea por versión del aula, así que repetir la pantalla no vuelve a
   * tocar la base.
   */
  const idsDeAulas = (aulas.datos ?? []).map(a => a.id).join(',')

  const asignaciones = useConsulta(
    async senal => {
      const ids = idsDeAulas ? idsDeAulas.split(',') : []
      const pares = await Promise.all(
        ids.map(async id => [id, await api.asignacionesDeAula(id, senal)] as const)
      )
      return new Map(pares)
    },
    [idsDeAulas],
    /* Asignar o retirar un curso —desde el aula o desde Cursos— relee los
       cursos de cada aula; sin esto la tarjeta seguía con los de antes. */
    { temas: ['programacion', 'curriculo'] }
  )

  const lista: AulaPanel[] = (aulas.datos ?? []).map(a => ({
    id: a.id,
    nombre: `${a.gradoNombre} ${a.letra}`,
    nivel: a.nivelNombre as NivelPanel,
    turno: a.turno === 'mañana' ? 'Mañana' : 'Tarde',
    tutor: a.tutorNombre ?? 'Sin tutor',
    cursos: (asignaciones.datos?.get(a.id) ?? []).map(x => x.curso),
    docentes: (asignaciones.datos?.get(a.id) ?? []).map(x => ({
      curso: x.curso,
      docente: x.docente,
    })),
    alumnos: a.matriculados,
    cupo: a.cupo,
    ciclo: String(anio.datos?.anio.anio ?? ''),
    gradoId: a.gradoId,
    letra: a.letra,
    anioLectivoId: a.anioLectivoId,
    matriculaAbierta: a.matriculaAbierta,
    novedad: novedadDe(a.matriculados, a.cupo, a.matriculaAbierta),
  }))

  return {
    aulas: lista,
    anioLectivoId: anioId,
    /*
     * Se sigue cargando mientras no haya año lectivo.
     *
     * Sin esto queda un render intermedio engañoso: la consulta de aulas se
     * resuelve al instante con `[]` porque todavía no tiene `anioId`, y ese
     * «ya terminé y no hay nada» hacía que la ficha de un aula redirigiera al
     * listado antes de que llegara la lista real.
     */
    cargando: anio.cargando || aulas.cargando || asignaciones.cargando || !anioId,
    refrescando:
      anio.refrescando || aulas.refrescando || asignaciones.refrescando,
    error: anio.error ?? aulas.error,
    recargar: aulas.recargar,
  }
}

/** Los cursos, para el explorador de cursos del panel. */
export function useCursosPanel() {
  const consulta = useConsulta(senal => api.cursosAdmin(senal), [], {
    temas: ['curriculo', 'programacion'],
  })
  return { ...consulta, cursos: consulta.datos ?? [] }
}

/** Las áreas del plan de estudios; llenan los selectores de área. */
export function useAreas() {
  const consulta = useConsulta(senal => api.areasCurriculo(senal), [], {
    temas: ['curriculo'],
  })
  return { ...consulta, areas: consulta.datos ?? [] }
}

/**
 * Las escrituras del plan de estudios: abrir un curso y ajustarlo.
 *
 * El código lo propone el servidor, que es el único que sabe cuáles están
 * tomados; la pantalla lo enseña mientras se escribe el nombre y se puede
 * sobrescribir a mano.
 */
export function useAccionesCursos() {
  const crear = useCallback(
    (datos: {
      areaId: string
      gradoId: string
      nombre: string
      codigo?: string
      horasSemanales?: number
    }) => api.crearCurso(datos),
    []
  )

  const editar = useCallback(
    (
      cursoId: string,
      cambios: {
        nombre?: string
        areaId?: string
        codigo?: string
        horasSemanales?: number
      }
    ) => api.editarCurso(cursoId, cambios),
    []
  )

  const codigoSugerido = useCallback(
    (gradoId: string, nombre: string) => api.codigoSugerido(gradoId, nombre),
    []
  )

  /**
   * Otro docente para el curso en una sección.
   *
   * Mueve la asignación entera, con sus actividades y notas: el backend la
   * actualiza en vez de retirarla y crear otra.
   */
  const reasignarDocente = useCallback(
    (asignacionId: string, docenteId: string) => api.reasignarDocente(asignacionId, docenteId),
    []
  )

  return { crear, editar, codigoSugerido, reasignarDocente }
}

/** Los niveles con sus grados; llenan el selector de aula nueva. */
export function useNiveles() {
  const consulta = useConsulta(senal => api.niveles(senal), [], {
    temas: ['matricula'],
  })
  return { ...consulta, niveles: consulta.datos ?? [] }
}

/** Los docentes, para elegir tutor o asignar cursos. */
export function useDocentes() {
  const consulta = useConsulta(senal => api.directorio('docente', 100, senal), [], {
    temas: ['personas'],
  })
  return { ...consulta, docentes: consulta.datos?.cuentas ?? [] }
}

/** Un alumno, en la forma que listan las tablas del panel. */
export interface AlumnoAdmin {
  id: string
  alumnoId: string
  matriculaId: string
  nombre: string
  email: string
  avatarUrl: string | null
  codigo: string
  apoderado: string
  matriculado: string
  matriculadoOrden: number
  ultimoAcceso: string
  ultimoAccesoOrden: number
  aula: string
}

/** Traduce una fila de nómina a lo que esperan las tablas. */
function aAlumnoAdmin(f: FilaNomina, aula: string): AlumnoAdmin {
  const dias = f.ultimoAccesoEn
    ? Math.floor((Date.now() - new Date(f.ultimoAccesoEn).getTime()) / 86_400_000)
    : Number.MAX_SAFE_INTEGER

  return {
    id: f.alumnoId,
    alumnoId: f.alumnoId,
    matriculaId: f.matriculaId,
    nombre: `${f.nombres} ${f.apellidos}`,
    email: f.email,
    avatarUrl: f.avatarUrl,
    codigo: f.codigo,
    apoderado: f.apoderado ?? 'Sin apoderado',
    matriculado: new Date(f.matriculadoEn).toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    matriculadoOrden: new Date(f.matriculadoEn).getTime(),
    /* «Nunca» y no una fecha falsa: una cuenta que jamás entró es un dato que
       administración necesita ver, no un hueco que rellenar. */
    ultimoAcceso:
      dias === Number.MAX_SAFE_INTEGER ? 'Nunca' : dias === 0 ? 'Hoy' : `Hace ${dias} d`,
    ultimoAccesoOrden: dias,
    aula,
  }
}

/** Alumnos de un aula, en la forma de la nómina del panel. */
export type AlumnoPanel = AlumnoAdmin & { aula: string }

export function useAlumnosDeAula(aulaId: string | undefined) {
  const consulta = useNomina(aulaId)

  const alumnos = (consulta.datos ?? []).map(f => aAlumnoAdmin(f, ''))
  return { ...consulta, alumnos }
}

/** Alumnos sin matrícula activa; es de donde sale la lista de matricular. */
/** Los ciclos de la institución, para mover un aula de año. */
export function useAniosLectivos() {
  const consulta = useConsulta(senal => api.aniosLectivos(senal), [], { temas: [] })
  return { ...consulta, anios: consulta.datos ?? [] }
}

export function useAlumnosSinAula() {
  const consulta = useConsulta(senal => api.alumnosSinAula(senal), [], {
    temas: ['matricula', 'personas'],
  })
  return { ...consulta, alumnos: consulta.datos ?? [] }
}

/** Las escrituras de gestión de aulas. */
export function useAccionesAulas() {
  const crear = useCallback(
    (datos: {
      gradoId: string
      letra: string
      turno: 'mañana' | 'tarde'
      cupo: number
      tutorDocenteId?: string
    }) => api.crearAula(datos),
    []
  )
  const editar = useCallback(
    (
      aulaId: string,
      cambios: {
        letra?: string
        turno?: 'mañana' | 'tarde'
        cupo?: number
        tutorDocenteId?: string
        gradoId?: string
        anioLectivoId?: string
        matriculaAbierta?: boolean
      }
    ) => api.editarAula(aulaId, cambios),
    []
  )
  const matricular = useCallback(
    (alumnoId: string, aulaId: string) => api.matricular({ alumnoId, aulaId }),
    []
  )

  /* El año lectivo hace falta para asignar: una asignación es de un curso en
     un aula durante un año, no para siempre. */
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const anioLectivoId = anio.datos?.anio.id

  /** Pone un curso a cargo de un docente en un aula. */
  const asignarCurso = useCallback(
    async (datos: { cursoId: string; aulaId: string; docenteId: string }) => {
      if (!anioLectivoId) return
      await api.asignarCurso({ ...datos, anioLectivoId })
    },
    [anioLectivoId]
  )

  /** Retira un curso del aula; lo ya dictado se conserva. */
  const retirarCurso = useCallback(
    (asignacionId: string) => api.retirarAsignacion(asignacionId),
    []
  )

  return { crear, editar, matricular, asignarCurso, retirarCurso }
}

/**
 * Las nóminas de varias aulas a la vez.
 *
 * Una petición por aula y en paralelo. Un endpoint que aceptara varias aulas
 * sería mejor, pero este camino reutiliza la caché del servidor —la nómina de
 * un aula se cachea por aula— y evita una consulta nueva que devolvería lo
 * mismo con otra forma.
 */
export function useNominaDeAulas(aulas: { id: string; nombre: string }[]) {
  const claves = aulas.map(a => a.id).join(',')

  const consulta = useConsulta(
    async senal => {
      const ids = claves ? claves.split(',') : []
      const nominas = await Promise.all(ids.map(id => api.nomina(id, senal)))
      return nominas.flatMap((filas, i) => filas.map(f => aAlumnoAdmin(f, aulas[i]?.nombre ?? '')))
    },
    [claves],
    { temas: ['matricula', 'personas'] }
  )

  return { ...consulta, alumnos: consulta.datos ?? [] }
}

/**
 * Los cursos en la forma del explorador del panel.
 *
 * El área es un campo libre en la base y el explorador la usa como clave de un
 * mapa de temas; si un colegio crea un área nueva, se cae a un tema neutro en
 * vez de romper la pantalla.
 */
export interface CursoPanel {
  /** El del currículo; es con lo que se edita. La ruta sigue yendo por código. */
  id: string
  codigo: string
  nombre: string
  docente: string
  nivel: NivelPanel
  grado: string
  gradoId: string
  area: string
  areaId: string
  horasSemanales: number
  /** En cuántas aulas se dicta; sin ninguna, el curso todavía no se dicta. */
  secciones: number
  dias: string[]
  alumnos: number
  bimestre: string
  actualizado: string
  estado: 'En curso' | 'Por iniciar'
}

export function useCursosExplorador() {
  const {
    cursos,
    cargando: cargandoCursos,
    refrescando: refrescandoCursos,
    error: errorCursos,
    recargar: recargarCursos,
  } = useCursosPanel()
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const ahora = useAhora()

  const hoy = ahora.toISOString().slice(0, 10)
  const enCurso = (anio.datos?.periodos ?? []).find(p => p.iniciaEn <= hoy && hoy <= p.terminaEn)

  const lista: CursoPanel[] = cursos.map(c => ({
    id: c.id,
    codigo: c.codigo,
    nombre: c.nombre,
    docente: c.docentes,
    nivel: c.nivel as NivelPanel,
    grado: c.grado,
    gradoId: c.gradoId,
    area: c.area,
    areaId: c.areaId,
    horasSemanales: c.horasSemanales,
    secciones: c.secciones,
    /* Los días concretos están en el horario del aula, no en el curso: un
       mismo curso se dicta en días distintos según la sección. Se enseñan las
       horas semanales, que sí son del curso. */
    dias: [],
    alumnos: c.alumnos,
    bimestre: enCurso?.nombre ?? '—',
    actualizado: '',
    /* Un curso está en marcha si tiene alguna sección asignada; sin docente ni
       aula todavía no se dicta, por más que exista en el currículo. */
    estado: c.secciones > 0 ? 'En curso' : 'Por iniciar',
  }))

  return {
    cursos: lista,
    /* El estado de carga cubre las dos consultas: con solo la del año, la
       pantalla se daba por cargada con la lista de cursos todavía vacía. */
    cargando: anio.cargando || cargandoCursos,
    refrescando: anio.refrescando || refrescandoCursos,
    error: anio.error ?? errorCursos,
    /* Relee el catálogo, que es lo único que cambia al editar un curso: el año
       lectivo y sus periodos no se mueven por guardar una ficha. */
    recargar: recargarCursos,
  }
}

// ── Cuentas ─────────────────────────────────────────────────

/** Los tres roles que lista la pantalla de cuentas. */
export type RolCuentaPanel = 'alumnos' | 'docentes' | 'padres'

const ROL_API: Record<RolCuentaPanel, 'alumno' | 'docente' | 'apoderado'> = {
  alumnos: 'alumno',
  docentes: 'docente',
  padres: 'apoderado',
}

export interface CuentaPanel {
  id: string
  nombre: string
  detalle: string
  vinculo: string
  email: string
  avatarUrl: string | null
  telefono: string
  alta: string
  altaOrden: number
  activa: boolean
  enLinea: boolean
}

/**
 * Las cuentas de un rol.
 *
 * El límite es alto pero no infinito: la pantalla pagina en el navegador, y
 * traer diez mil filas para enseñar veinte sería tirar la conexión del colegio
 * por una tabla. Cuando la cifra crezca, la paginación tiene que bajar al
 * servidor.
 */
export function useCuentasPanel(rol: RolCuentaPanel) {
  const consulta = useConsulta(senal => api.directorio(ROL_API[rol], 500, senal), [rol], {
    temas: ['personas', 'matricula'],
  })

  const cuentas: CuentaPanel[] = (consulta.datos?.cuentas ?? []).map(c => ({
    id: c.usuarioId,
    nombre: c.nombre,
    detalle: c.meta,
    vinculo: c.meta,
    email: c.email,
    avatarUrl: c.avatarUrl,
    telefono: c.telefono ?? '—',
    alta: new Date(c.creadoEn).toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    altaOrden: new Date(c.creadoEn).getTime(),
    activa: c.activa,
    /* No hay presencia en tiempo real todavía: mejor un punto apagado que uno
       verde que no significa nada. */
    enLinea: false,
  }))

  return { ...consulta, cuentas, total: consulta.datos?.total ?? 0 }
}

/**
 * Una cuenta con su perfil; es lo que abre la pantalla de edición.
 *
 * Sin id no pide nada: la misma pantalla sirve para dar de alta, y entonces no
 * hay cuenta que traer.
 */
export function useDetalleCuenta(usuarioId: string | undefined) {
  const consulta = useConsulta(
    senal => (usuarioId ? api.cuenta(usuarioId, senal) : Promise.resolve(null)),
    [usuarioId],
    { temas: ['personas'] }
  )
  return { ...consulta, cuenta: consulta.datos }
}

/**
 * Las cuentas de un rol con su `perfilId`.
 *
 * Es lo que hace falta para operar —matricular, vincular, poner de tutor—,
 * porque las relaciones del dominio cuelgan del perfil y no del usuario. El
 * listado de la pantalla de cuentas, en cambio, usa `useCuentasPanel`, que ya
 * viene con los campos formateados para la tabla.
 */
export function usePerfilesDe(rol: RolCuentaPanel) {
  const consulta = useConsulta(senal => api.directorio(ROL_API[rol], 500, senal), [rol], {
    temas: ['personas', 'matricula'],
  })
  return { ...consulta, perfiles: consulta.datos?.cuentas ?? [] }
}

/**
 * Las escrituras de cuentas.
 *
 * Alta, edición, contraseña y estado. El alta devuelve la contraseña
 * provisional cuando la generó el servidor: es la única vez que viaja en
 * claro, así que quien llame tiene que enseñarla en el acto.
 */
/**
 * Las cuentas con acceso al panel y las que pueden recibirlo.
 *
 * Solo la cuenta de dirección las pide: para cualquier otra el servidor
 * respondería 403, así que con `activo` en falso no se pregunta nada. Van por
 * el tema `personas`, el mismo que usa el evento de accesos: si la dirección
 * cambia algo desde otra pestaña, la lista se relee sola.
 */
export function useAccesosAdministrativos(activo: boolean) {
  const accesos = useConsulta<AccesoAdministrativo[]>(
    senal => (activo ? api.administradores(senal) : Promise.resolve([])),
    [activo],
    { temas: ['personas'] }
  )
  const candidatos = useConsulta<CandidatoAdministracion[]>(
    senal => (activo ? api.candidatosAdministracion(senal) : Promise.resolve([])),
    [activo],
    { temas: ['personas'] }
  )

  const asignar = useCallback(
    async (usuarioId: string, modulos: ModuloAdmin[]) => {
      const hecho = await api.asignarAccesos(usuarioId, modulos)
      accesos.recargar()
      candidatos.recargar()
      return hecho
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accesos.recargar, candidatos.recargar]
  )

  return {
    accesos: accesos.datos ?? [],
    candidatos: candidatos.datos ?? [],
    cargando: accesos.cargando,
    refrescando: accesos.refrescando,
    error: accesos.error ?? candidatos.error,
    recargar: accesos.recargar,
    asignar,
  }
}

export function useAccionesCuentas() {
  const crear = useCallback(
    (datos: {
      nombres: string
      apellidos: string
      email: string
      papel: PapelCuenta
      contrasena?: string
      docTipo?: TipoDocumento
      docNumero?: string
      telefono?: string
      especialidad?: string
    }) => api.crearCuenta(datos),
    []
  )

  const editar = useCallback(
    (usuarioId: string, cambios: CambiosDeCuenta) => api.editarCuenta(usuarioId, cambios),
    []
  )

  /** Sin contraseña la genera el servidor y la devuelve una única vez. */
  const restablecerContrasena = useCallback(
    (usuarioId: string, contrasena?: string) =>
      api.restablecerContrasena(usuarioId, contrasena),
    []
  )

  const cambiarEstado = useCallback(
    (usuarioId: string, activa: boolean) => api.cambiarEstadoCuenta(usuarioId, activa),
    []
  )

  const eliminar = useCallback(
    (usuarioIds: string[]) => api.eliminarCuentas(usuarioIds),
    []
  )

  /** Ata un apoderado a un alumno; es lo que le abre el portal de padres. */
  const vincular = useCallback(
    (datos: {
      apoderadoId: string
      alumnoId: string
      parentesco: Parentesco
      esPrincipal?: boolean
    }) => api.vincularApoderado(datos),
    []
  )

  const desvincular = useCallback(
    (apoderadoId: string, alumnoId: string) => api.desvincularApoderado(apoderadoId, alumnoId),
    []
  )

  /** Matricula al alumno en un aula del año en curso. */
  const matricular = useCallback(
    (alumnoId: string, aulaId: string) => api.matricular({ alumnoId, aulaId }),
    []
  )

  /**
   * El detalle de una cuenta, pedido a mano.
   *
   * `useDetalleCuenta` sirve para pintar; esto es para el alta: al crear la
   * cuenta hace falta su `perfilId` —la fila de `alumnos` o `apoderados`— para
   * matricularla o vincularla, y el alta solo devuelve el del usuario.
   */
  const detalleDe = useCallback((usuarioId: string) => api.cuenta(usuarioId), [])

  return {
    crear,
    editar,
    restablecerContrasena,
    cambiarEstado,
    eliminar,
    vincular,
    desvincular,
    matricular,
    detalleDe,
  }
}

/**
 * Cuándo se habló por última vez con cada cuenta.
 *
 * Sale de los hilos propios —los que administración tiene con cada persona—,
 * que es lo único que el servidor devuelve y lo único que debe devolver: los
 * hilos de un docente con una familia no son de administración. Antes la
 * tarjeta lo dejaba en blanco porque el dato no estaba en ninguna parte.
 */
export function useUltimoMensaje() {
  const { usuario } = useSesion()
  const miId = usuario?.id ?? ''
  const consulta = useConsulta(senal => api.chats(senal), [], {
    temas: ['mensajeria'],
  })

  const ultimo = new Map<string, string>()

  for (const chat of consulta.datos ?? []) {
    if (!chat.ultimoMensajeEn) continue
    for (const participante of chat.participantes) {
      if (participante.usuarioId === miId) continue
      const previo = ultimo.get(participante.usuarioId)
      /* Con varios hilos con la misma persona vale el más reciente. */
      if (!previo || previo < chat.ultimoMensajeEn) {
        ultimo.set(participante.usuarioId, chat.ultimoMensajeEn)
      }
    }
  }

  return { ...consulta, ultimo }
}

/** Hilos de una cuenta visibles únicamente para la supervisión administrativa. */
export function useChatsAuditadosDeCuenta(usuarioId: string | undefined) {
  const consulta = useConsulta(
    senal => (usuarioId ? api.chatsAuditadosDeCuenta(usuarioId, senal) : Promise.resolve([])),
    [usuarioId],
    { temas: ['mensajeria'] }
  )
  return { ...consulta, chats: consulta.datos ?? [] }
}

/** Historial supervisado; el aviso WebSocket global provoca la recarga. */
export function useMensajesAuditados(chatId: string | undefined) {
  const consulta = useConsulta(
    senal => (chatId ? api.mensajesAuditados(chatId, senal) : Promise.resolve(null)),
    [chatId],
    { temas: ['mensajeria'] }
  )
  /* El backend pagina del más nuevo al más viejo —así el cursor sirve para ir
     hacia atrás—; el hilo se lee al revés, de arriba abajo como en el portal. */
  const mensajes = useMemo(() => [...(consulta.datos?.datos ?? [])].reverse(), [consulta.datos])
  return { ...consulta, mensajes }
}

// ── Notas de una sección ────────────────────────────────────

/**
 * La matriz de notas de una sección: alumnos × criterios.
 *
 * Devuelve también el plan de evaluación, porque las columnas de la tabla son
 * las competencias y los criterios del curso —no una lista fija—.
 *
 * La nota de un criterio es la que dejó calificar un trabajo entregado, o la
 * que administración cargó a mano si no hay ninguna: `useNotasBorrador` es
 * quien escribe esa segunda vía.
 */
export function useMatrizNotas(asignacionId: string | undefined, periodoId: string | undefined) {
  const consulta = useConsulta(
    senal =>
      asignacionId && periodoId
        ? api.matrizNotas(asignacionId, periodoId, senal)
        : Promise.resolve(null),
    [asignacionId, periodoId],
    { temas: ['calificacion', 'entregas'] }
  )

  const m = consulta.datos

  const grupos: {
    id: string
    label: string
    columnas: { id: string; label: string }[]
    soloLectura?: boolean
    enPromedio?: boolean
  }[] = (m?.competencias ?? []).map(c => ({
    id: c.id,
    label: c.descripcion,
    columnas: c.criterios.map(cr => ({ id: cr.id, label: cr.descripcion })),
  }))

  /* Las tareas calificadas del bimestre, como un bloque más. Sus notas salen
     de calificar cada tarea, así que acá no se editan, y cuentan para el
     promedio solo si el docente lo decidió. */
  if (m && m.tareas.actividades.length > 0) {
    grupos.push({
      id: 'tareas',
      label: 'Tareas calificadas',
      columnas: m.tareas.actividades.map(a => ({ id: a.id, label: a.titulo })),
      soloLectura: true,
      enPromedio: m.tareas.incluidas,
    })
  }

  /** Índice alumno → criterio o tarea → nota, que es como lo lee la tabla. */
  const notas: Record<string, Record<string, number | null>> = {}
  for (const fila of m?.alumnos ?? []) notas[fila.alumnoId] = { ...fila.notas, ...fila.notasTareas }

  /** El promedio oficial de cada alumno, el mismo que ven el docente y el alumno. */
  const oficiales: Record<string, number | null> = {}
  for (const fila of m?.alumnos ?? []) oficiales[fila.alumnoId] = fila.promedioOficial

  return { ...consulta, grupos, notas, oficiales, filas: m?.alumnos ?? [] }
}

/**
 * Borrador de edición de una matriz de notas: lo que administración tecleó y
 * todavía no mandó al servidor. Nada se guarda hasta apretar «Guardar» —de
 * ahí el botón—, y se guarda por sección (`activa.id`) para que cambiar de
 * pestaña y volver no pierda lo escrito.
 *
 * A diferencia del docente, administración puede pisar cualquier nota en
 * cualquier momento: por eso el borrador no distingue celdas «bloqueadas», y
 * al guardar simplemente manda lo que haya, número o borrado.
 */
export function useNotasBorrador(
  activa: { id: string } | null | undefined,
  actual: { id: string } | null | undefined,
  notas: Record<string, Record<string, number | null>>,
  recargar: () => void
) {
  /* Por sección y por bimestre: lo tecleado en el II no se manda al III al
     cambiar de bimestre, ni se pierde al volver. */
  const clave = `${activa?.id ?? ''}/${actual?.id ?? ''}`
  const [borradores, setBorradores] = useState<Record<string, Record<string, Record<string, number | null>>>>(
    {}
  )
  const grupo = borradores[clave] ?? {}

  /** Lo que ve la tabla: la nota oficial, o el borrador si se tecleó algo. */
  const notasConBorrador = useMemo(() => {
    const combinado: Record<string, Record<string, number | null>> = {}
    for (const alumnoId of Object.keys(notas)) {
      combinado[alumnoId] = { ...notas[alumnoId], ...grupo[alumnoId] }
    }
    return combinado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notas, grupo])

  /** Teclear una nota o borrarla (`valor: null`) queda en el borrador. */
  const escribir = (alumnoId: string, criterioId: string, valor: number | null) => {
    setBorradores(prev => {
      const g = { ...(prev[clave] ?? {}) }
      const original = notas[alumnoId]?.[criterioId] ?? null
      const fila = { ...(g[alumnoId] ?? {}) }
      // Volver al valor de siempre no es un cambio: no hace falta guardarlo.
      if (valor === original) delete fila[criterioId]
      else fila[criterioId] = valor
      if (Object.keys(fila).length) g[alumnoId] = fila
      else delete g[alumnoId]
      return { ...prev, [clave]: g }
    })
  }

  const totalPendientes = Object.values(grupo).reduce((s, f) => s + Object.keys(f).length, 0)

  /** Manda de una vez todo lo tecleado; lo que falla se queda en el borrador. */
  const guardar = useAccion(async () => {
    if (!activa || !actual) return
    const entradas = Object.entries(grupo).flatMap(([alumnoId, fila]) =>
      Object.entries(fila).map(([criterioId, nota]) => ({ alumnoId, criterioId, nota }))
    )
    if (!entradas.length) return

    const resultados = await Promise.allSettled(
      entradas.map(e =>
        e.nota === null
          ? api.borrarNotaManual({
              asignacionId: activa.id,
              alumnoId: e.alumnoId,
              criterioId: e.criterioId,
              periodoId: actual.id,
            })
          : api.registrarNotaManual({
              asignacionId: activa.id,
              alumnoId: e.alumnoId,
              criterioId: e.criterioId,
              periodoId: actual.id,
              nota: e.nota,
            })
      )
    )

    const fallidas = new Set(
      resultados
        .map((r, i) => (r.status === 'rejected' ? `${entradas[i].alumnoId}:${entradas[i].criterioId}` : null))
        .filter((k): k is string => k !== null)
    )

    setBorradores(prev => {
      const g = prev[clave]
      if (!g) return prev
      const siguiente: Record<string, Record<string, number | null>> = {}
      for (const alumnoId in g) {
        const filaLimpia: Record<string, number | null> = {}
        for (const criterioId in g[alumnoId]) {
          if (fallidas.has(`${alumnoId}:${criterioId}`)) filaLimpia[criterioId] = g[alumnoId][criterioId]
        }
        if (Object.keys(filaLimpia).length) siguiente[alumnoId] = filaLimpia
      }
      return { ...prev, [clave]: siguiente }
    })

    recargar()

    const primerFallo = resultados.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (fallidas.size && primerFallo) throw primerFallo.reason
  })

  /* Estable entre renders a propósito: `NotasAula` la pasa como dependencia
     de un efecto para reportarla hacia arriba, y una función nueva en cada
     render —aunque haga lo mismo— dispararía ese efecto sin parar. */
  const guardarCambios = useCallback(() => void guardar.ejecutar(), [guardar.ejecutar])

  return {
    notas: notasConBorrador,
    escribir,
    totalPendientes,
    guardar: guardarCambios,
    guardando: guardar.enCurso,
    errorGuardado: guardar.error ? mensajeAmable(guardar.error) : null,
  }
}

/** Las asignaciones de un aula: un curso por pestaña en las notas del aula. */
export function useAsignacionesDeAula(aulaId: string | undefined) {
  /* Del endpoint de asignaciones y no del horario: el horario solo conoce los
     cursos que ya tienen bloques, así que uno recién asignado no aparecía, y
     además no dice quién lo dicta. */
  const asignaciones = useConsulta(
    senal => (aulaId ? api.asignacionesDeAula(aulaId, senal) : Promise.resolve([])),
    [aulaId],
    { temas: ['programacion', 'curriculo'] }
  )

  return {
    ...consulta(asignaciones),
    asignaciones: (asignaciones.datos ?? []).map(a => ({
      id: a.id,
      cursoId: a.cursoId,
      curso: a.curso,
      docente: a.docente,
    })),
  }
}

/** Reexpone los tres campos de estado de una consulta. */
function consulta<T>(c: {
  cargando: boolean
  refrescando: boolean
  error: import('@kooaly/api').ErrorApi | null
  recargar: () => void
  datos: T
}) {
  return {
    cargando: c.cargando,
    refrescando: c.refrescando,
    error: c.error,
    recargar: c.recargar,
  }
}

/** Los periodos del año activo, para elegir bimestre. */
export function usePeriodos() {
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const ahora = useAhora()
  const periodos = anio.datos?.periodos ?? []

  return {
    periodos,
    /* El bimestre en curso —o el último que empezó—, con el mismo criterio
       que los demás portales. */
    actual: periodoVigente(periodos, ahora),
    cargando: anio.cargando,
    error: anio.error,
  }
}

/**
 * Las secciones en que se dicta un curso.
 *
 * Un curso del currículo puede darse en varias aulas a la vez, y cada una
 * tiene su propia matriz de notas: por eso la pantalla del curso necesita
 * elegir sección antes de poder enseñar nada.
 */
/** Una sección donde se dicta un curso. `id` es el de la asignación. */
export interface SeccionDeCurso {
  id: string
  aula: string
  aulaId: string
  docente: string
  docenteId: string
}

/**
 * Las secciones donde se dicta un curso: aula y docente de cada una.
 *
 * Se buscan por el **id** del curso y no por su nombre. Por nombre, renombrar
 * el curso lo desenganchaba de sus propias secciones en el rato entre guardar
 * y releer, y dos cursos homónimos de grados distintos se mezclaban.
 */
export function useAsignacionesDeCurso(cursoId: string | undefined) {
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const anioId = anio.datos?.anio.id

  const aulas = useConsulta(
    senal => (anioId ? api.aulas(anioId, senal) : Promise.resolve([])),
    [anioId],
    { temas: ['matricula', 'programacion'] }
  )

  /* Se recorren las asignaciones de cada aula porque es donde vive la relación
     aula–curso–docente; un endpoint de asignaciones por curso devolvería lo
     mismo y es lo que convendría añadir si esta pantalla se vuelve pesada. */
  const claves = (aulas.datos ?? []).map(a => a.id).join(',')

  const consulta = useConsulta(
    async senal => {
      if (!cursoId || !claves) return []
      const ids = claves.split(',')
      const porAula = await Promise.all(ids.map(id => api.asignacionesDeAula(id, senal)))
      const salida: SeccionDeCurso[] = []

      for (const [i, asignaciones] of porAula.entries()) {
        const aula = (aulas.datos ?? [])[i]
        if (!aula) continue
        /* Solo las de este curso: sin el filtro, la pantalla de un curso
           listaba como suyas todas las secciones del colegio. */
        for (const a of asignaciones.filter(x => x.cursoId === cursoId)) {
          salida.push({
            id: a.id,
            aula: `${aula.gradoNombre} ${aula.letra}`,
            aulaId: aula.id,
            docente: a.docente,
            docenteId: a.docenteId,
          })
        }
      }
      return salida
    },
    [cursoId, claves],
    /* Cambian si alguien reasigna el docente o asigna el curso a otra aula
       (programación), o si se renombra el curso (currículo). */
    { temas: ['programacion', 'curriculo'] }
  )

  return { ...consulta, secciones: consulta.datos ?? [] }
}

/**
 * La asistencia de un aula día a día, con el rango que se está mirando.
 *
 * El rango va del primero del mes a hoy y no al fin de mes: contar como
 * faltas las clases que todavía no se dictaron hundiría el porcentaje al
 * empezar el mes.
 */
/**
 * La asistencia de un aula en un mes: `mes` es su primer día. Por omisión, el
 * actual. El servidor no pasa de hoy, así que pedir el mes entero es seguro.
 *
 * Las fechas se arman en hora local y no con `toISOString`, que las pasa a
 * UTC: de noche en Lima eso ya es el día siguiente.
 */
export function useAsistenciaDeAula(aulaId: string | undefined, mes?: Date) {
  const hoy = useAhora()
  const base = mes ?? new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  const fechaLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const desde = fechaLocal(new Date(base.getFullYear(), base.getMonth(), 1))
  const hasta = fechaLocal(new Date(base.getFullYear(), base.getMonth() + 1, 0))

  const consulta = useConsulta(
    senal =>
      aulaId
        ? api.asistenciaDeAula(aulaId, desde, hasta, senal)
        : Promise.resolve({ dias: [], alumnos: [] }),
    [aulaId, desde, hasta],
    { temas: ['asistencia'] }
  )

  return {
    ...consulta,
    dias: consulta.datos?.dias ?? [],
    filas: consulta.datos?.alumnos ?? [],
  }
}

/** Una corrección puntual reconsulta la grilla; el servidor actualiza todas las sesiones del día. */
export function useAccionesAsistencia(alTerminar: () => void) {
  const corregirDia = useCallback(
    async (
      aulaId: string,
      datos: {
        alumnoId: string
        fecha: string
        estado: 'asistio' | 'tardanza' | 'falta' | 'justificado'
      }
    ) => {
      await api.corregirAsistenciaDeAula(aulaId, datos)
      alTerminar()
    },
    [alTerminar]
  )
  return { corregirDia }
}

/**
 * Los días de clase de un alumno, con su estado y sus horas.
 *
 * Es lo que pinta el calendario de su ficha. El rango cubre el año lectivo
 * entero: el calendario navega mes a mes, así que los necesita todos.
 */
export function useDiasDeAsistencia(alumnoId: string | undefined) {
  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })
  const desde = anio.datos?.anio.iniciaEn
  const hasta = anio.datos?.anio.terminaEn

  const consulta = useConsulta(
    senal =>
      alumnoId && desde && hasta
        ? api.diasDeAsistencia(alumnoId, desde, hasta, senal)
        : Promise.resolve([]),
    [alumnoId, desde, hasta],
    { temas: ['asistencia'] }
  )

  return {
    ...consulta,
    dias: consulta.datos ?? [],
    cargando: anio.cargando || consulta.cargando,
    refrescando: anio.refrescando || consulta.refrescando,
    error: anio.error ?? consulta.error,
  }
}

// ── Horario del aula ────────────────────────────────────────

/* El tinte se reparte por posición del curso en la lista, que es estable. */
const COLORES = Object.keys(coloresBloque) as ColorBloque[]

/** Un bloque del horario tal como lo pinta y lo edita el panel. */
export type BloqueHorarioPanel = Bloque

/** Lo que hace falta para crear o mover un bloque. */
export type BloqueNuevo = Omit<Bloque, 'id'>

/** Minutos desde medianoche a partir de un "HH:MM:SS" de Postgres. */
function aMinutos(hora: string): number {
  const [h, m] = hora.split(':')
  return Number(h) * 60 + Number(m)
}

/** Y la vuelta, en el formato que acepta el servidor. */
const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

/**
 * El horario de un aula, con lo que hace falta para editarlo.
 *
 * Cada curso conserva su tinte en todos los días de la semana: el color sale
 * de la posición del curso en la lista, que es estable, y no de un valor
 * guardado —el color es cosa de la pantalla, no del horario—.
 */
export function useHorarioDeAula(aulaId: string | undefined) {
  const consulta = useConsulta(
    senal => (aulaId ? api.horarioDeAula(aulaId, senal) : Promise.resolve([])),
    [aulaId],
    { temas: ['programacion'] }
  )

  const crudos = consulta.datos ?? []
  const nombres = [
    ...new Set(crudos.map(b => b.cursoNombre).filter((n): n is string => n !== null)),
  ].sort()

  const bloques: BloqueHorarioPanel[] = crudos.map(b => ({
    id: b.id,
    titulo: b.cursoNombre ?? (b.tipo === 'receso' ? 'Receso' : 'Almuerzo'),
    docente: b.docenteNombres ?? undefined,
    modalidad: b.modalidad,
    asignacionId: b.asignacionId,
    /* La base guarda 1 = lunes y el calendario espera 0 = lunes; receso y
       almuerzo cruzan la semana, así que van sin día. */
    dia: b.tipo === 'clase' ? b.diaSemana - 1 : null,
    inicio: aMinutos(b.horaInicio),
    fin: aMinutos(b.horaFin),
    color: b.cursoNombre ? COLORES[nombres.indexOf(b.cursoNombre) % COLORES.length] : undefined,
    tipo: b.tipo === 'clase' ? ('clase' as const) : (b.tipo as 'receso' | 'almuerzo'),
  }))

  return { ...consulta, bloques }
}

/** Alta, edición y baja de bloques; cada una relee el horario al terminar. */
export function useAccionesHorario(alTerminar: () => void) {
  const agregar = useCallback(
    async (aulaId: string, nuevos: BloqueNuevo[]) => {
      /* En serie y no en paralelo: la base rechaza los solapes con un EXCLUDE,
         y mandándolos a la vez el mensaje de error no diría cuál chocó. */
      for (const bloque of nuevos) {
        await api.agregarBloqueHorario({
          aulaId,
          ...(bloque.asignacionId ? { asignacionId: bloque.asignacionId } : {}),
          /* El calendario cuenta 0 = lunes y la base 1 = lunes. Receso y
             almuerzo no tienen día propio: se ponen el lunes, que es cuando
             empieza la semana. */
          diaSemana: (bloque.dia ?? 0) + 1,
          horaInicio: aHora(bloque.inicio),
          horaFin: aHora(bloque.fin),
          tipo: bloque.tipo,
          modalidad: bloque.modalidad,
        })
      }
      alTerminar()
    },
    [alTerminar]
  )

  const editar = useCallback(
    async (bloqueId: string, datos: BloqueNuevo) => {
      await api.editarBloqueHorario(bloqueId, {
        asignacionId: datos.asignacionId ?? null,
        diaSemana: (datos.dia ?? 0) + 1,
        horaInicio: aHora(datos.inicio),
        horaFin: aHora(datos.fin),
        tipo: datos.tipo,
        modalidad: datos.modalidad,
      })
      alTerminar()
    },
    [alTerminar]
  )

  const eliminar = useCallback(
    async (bloqueId: string) => {
      await api.eliminarBloqueHorario(bloqueId)
      alTerminar()
    },
    [alTerminar]
  )

  return { agregar, editar, eliminar }
}

// ── Actividades ─────────────────────────────────────────────

/** Una fecha ISO en el formato que escribe un `datetime-local`, en local. */
function aCampoFecha(iso: string | null): string {
  if (!iso) return ''
  const f = new Date(iso)
  const dos = (n: number) => String(n).padStart(2, '0')
  return (
    `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}` +
    `T${dos(f.getHours())}:${dos(f.getMinutes())}`
  )
}

/** Y la vuelta: lo que escribió el campo, como instante. */
function aIso(campo: string): string | null {
  if (!campo) return null
  const fecha = new Date(campo)
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString()
}

/** Cómo se llama en pantalla cada tipo de actividad del backend. */
const TIPO_ACTIVIDAD: Record<string, string> = {
  tarea_calificada: 'Tarea calificada',
  tarea_libre: 'Tarea',
  evaluacion: 'Evaluación',
  foro: 'Foro',
}

/**
 * En qué columna del tablero cae una actividad.
 *
 * No se guarda en ninguna parte: se deduce de su ventana y de cuánto lleva
 * corregido. Una actividad está «en curso» porque hoy cae dentro de su plazo,
 * no porque alguien la haya marcado.
 */
function estadoDeActividad(
  a: { publicadaEn: string | null; abreEn: string | null; cierraEn: string | null },
  conteos: { entregas: number; calificadas: number },
  ahora: Date
): EstadoActividadPanel {
  if (!a.publicadaEn) return 'programada'
  if (a.abreEn && new Date(a.abreEn) > ahora) return 'programada'

  const cerrada = a.cierraEn !== null && new Date(a.cierraEn) < ahora
  if (!cerrada) return 'en-curso'

  return conteos.entregas > conteos.calificadas ? 'revision' : 'calificada'
}

type EstadoActividadPanel = 'programada' | 'en-curso' | 'revision' | 'calificada'

export interface ActividadPanel {
  id: string
  titulo: string
  tipo: string
  estado: EstadoActividadPanel
  entregas: number
  total: number
  calificadas: number
  docente: string
  publicada: boolean
  publicado: string
  entrega: string
  descripcion: string
}

/** Cómo le fue a un alumno en una actividad. */
export interface CeldaDesglose {
  /** Nota de 0 a 20; nula si no se calificó. */
  nota: number | null
  /** Si presentó algo, a tiempo o tarde. */
  entrego: boolean
}

/** Una columna del desglose: una actividad publicada. */
export interface ActividadDesglose {
  id: string
  titulo: string
  /** Cierre legible («12 oct»); vacío si la actividad no cierra. */
  cierre: string
}

/** Las actividades de un mismo tipo, que van juntas bajo un rótulo. */
export interface GrupoDesglose {
  tipo: 'tarea_calificada' | 'evaluacion' | 'tarea_libre'
  titulo: string
  /** Una tarea no calificada no lleva nota: se muestra si se entregó. */
  calificable: boolean
  actividades: ActividadDesglose[]
}

export interface FilaDesglose {
  alumnoId: string
  nombre: string
  codigo: string
  celdas: Record<string, CeldaDesglose>
}

/** Los grupos, en el orden en que se leen. Los foros no se califican. */
const GRUPOS_DESGLOSE: Omit<GrupoDesglose, 'actividades'>[] = [
  { tipo: 'tarea_calificada', titulo: 'Tareas calificadas', calificable: true },
  { tipo: 'evaluacion', titulo: 'Evaluaciones', calificable: true },
  { tipo: 'tarea_libre', titulo: 'Tareas no calificadas', calificable: false },
]

/**
 * La nota de cada alumno en cada actividad de una asignación.
 *
 * Es el desglose, no la boleta: lo que sacó en cada tarea y evaluación tal
 * como la corrigió el docente. La nota de la boleta —por competencia, con su
 * logro— se lleva desde el aula.
 *
 * Una petición por actividad y no una por alumno: `entregasDe` devuelve la
 * nómina entera de la sección, con o sin entrega, así que diez actividades
 * son diez viajes aunque el aula tenga cuarenta alumnos. Van en paralelo y
 * en una sola consulta, para que la tabla tenga un único «cargando».
 *
 * Solo lo publicado: un borrador todavía no lo ve el alumno y no puede tener
 * entregas que mostrar.
 */
export function useDesgloseDeNotas(asignacionId: string | undefined) {
  const consulta = useConsulta(
    async senal => {
      if (!asignacionId) return null
      const tablero = await api.tableroDeAsignacion(asignacionId, senal)
      const publicadas = tablero.filter(a => a.publicadaEn !== null && a.tipo !== 'foro')
      const entregas = await Promise.all(publicadas.map(a => api.entregasDe(a.actividadId, senal)))
      return { publicadas, entregas }
    },
    [asignacionId],
    { temas: ['actividades', 'entregas', 'calificacion'] }
  )

  const { grupos, filas } = useMemo(() => {
    const datos = consulta.datos
    if (!datos) return { grupos: [] as GrupoDesglose[], filas: [] as FilaDesglose[] }

    const grupos: GrupoDesglose[] = GRUPOS_DESGLOSE.map(g => ({
      ...g,
      actividades: datos.publicadas
        .filter(a => a.tipo === g.tipo)
        .map(a => ({ id: a.actividadId, titulo: a.titulo, cierre: aCampoFecha(a.cierraEn) })),
    })).filter(g => g.actividades.length > 0)

    const porAlumno = new Map<string, FilaDesglose>()
    datos.publicadas.forEach((actividad, i) => {
      for (const e of datos.entregas[i] ?? []) {
        const fila = porAlumno.get(e.alumnoId) ?? {
          alumnoId: e.alumnoId,
          nombre: `${e.nombres} ${e.apellidos}`,
          codigo: e.codigo,
          celdas: {},
        }
        fila.celdas[actividad.actividadId] = {
          nota: e.nota,
          entrego: e.estado !== 'pendiente',
        }
        porAlumno.set(e.alumnoId, fila)
      }
    })

    const filas = [...porAlumno.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    return { grupos, filas }
  }, [consulta.datos])

  return { ...consulta, grupos, filas }
}

/** Las actividades de una sección, tal como las pinta el tablero. */
export function useTableroDeAsignacion(asignacionId: string | undefined) {
  const ahora = useAhora()
  const consulta = useConsulta(
    senal =>
      asignacionId ? api.tableroDeAsignacion(asignacionId, senal) : Promise.resolve([]),
    [asignacionId],
    { temas: ['actividades', 'entregas', 'calificacion'] }
  )

  const actividades: ActividadPanel[] = (consulta.datos ?? []).map(a => ({
    id: a.actividadId,
    titulo: a.titulo,
    tipo: TIPO_ACTIVIDAD[a.tipo] ?? a.tipo,
    estado: estadoDeActividad(a, a, ahora),
    entregas: a.entregas,
    total: a.matriculados,
    calificadas: a.calificadas,
    docente: a.docente,
    publicada: a.publicadaEn !== null,
    publicado: aCampoFecha(a.abreEn ?? a.publicadaEn),
    entrega: aCampoFecha(a.cierraEn),
    descripcion: textoDeConsigna(a.consigna),
  }))

  return { ...consulta, actividades }
}

/**
 * Lo que un alumno lleva en cada actividad de una sección.
 *
 * Es el desglose de su promedio: de dónde sale la nota del curso. Las que no
 * entregó figuran igual, sin nota, porque son justamente las que lo explican.
 */
export function useNotasPorActividad(
  alumnoId: string | undefined,
  asignacionId: string | undefined
) {
  const consulta = useConsulta(
    senal =>
      alumnoId && asignacionId
        ? api.notasPorActividad(alumnoId, asignacionId, senal)
        : Promise.resolve([]),
    [alumnoId, asignacionId],
    { temas: ['calificacion', 'entregas', 'actividades'] }
  )

  const actividades = (consulta.datos ?? []).map(a => ({
    id: a.actividadId,
    titulo: a.titulo,
    tipo: TIPO_ACTIVIDAD[a.tipo] ?? a.tipo,
    cierra: aCampoFecha(a.cierraEn),
    entregada: a.estado !== 'pendiente',
    nota: a.nota,
  }))

  return { ...consulta, actividades }
}

/**
 * Lo que administración puede cambiar de una actividad.
 *
 * Editar el enunciado y la ventana, y devolverla a borrador o volver a
 * publicarla. Borrarla no: lo entregado y lo calificado cuelgan de ella, y
 * quitarla de en medio dejaría notas sin actividad a la que pertenecer.
 */
export function useAccionesActividades(alTerminar: () => void) {
  const editar = useCallback(
    async (
      actividadId: string,
      cambios: { titulo?: string; descripcion?: string; publicado?: string; entrega?: string }
    ) => {
      await api.editarActividad(actividadId, {
        ...(cambios.titulo !== undefined ? { titulo: cambios.titulo } : {}),
        ...(cambios.descripcion !== undefined
          ? { consigna: cambios.descripcion ? [{ texto: cambios.descripcion }] : [] }
          : {}),
        ...(cambios.publicado !== undefined ? { abreEn: aIso(cambios.publicado) } : {}),
        ...(cambios.entrega !== undefined ? { cierraEn: aIso(cambios.entrega) } : {}),
      })
      alTerminar()
    },
    [alTerminar]
  )

  const publicar = useCallback(
    async (actividadId: string, publicada: boolean) => {
      await api.publicarActividad(actividadId, publicada)
      alTerminar()
    },
    [alTerminar]
  )

  return { editar, publicar }
}

// ── Tesorería ───────────────────────────────────────────────

/** Estado de cobranza de todas las matrículas. */
export function useCobranza() {
  const consulta = useConsulta(senal => api.cobranza(senal), [], {
    /* La fila también trae la foto de la cuenta; debe renovarse al cambiarla. */
    temas: ['tesoreria', 'personas'],
  })
  return { ...consulta, filas: consulta.datos ?? [] }
}

/** Recaudación mes a mes del año lectivo. */
export function useRecaudacion() {
  const consulta = useConsulta(senal => api.recaudacion(senal), [], {
    temas: ['tesoreria'],
  })

  const MES_CORTO = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Oct',
    'Nov',
    'Dic',
  ]

  const puntos = (consulta.datos ?? []).map(p => ({
    ...p,
    /* «2026-03» → «Mar»: el eje del gráfico no tiene ancho para más, y el año
       ya está dicho en el título de la pantalla. */
    etiqueta: MES_CORTO[Number(p.mes.slice(5, 7)) - 1] ?? p.mes,
  }))

  return { ...consulta, puntos }
}

/** Medios y conceptos con que caja trabaja. */
export function useCatalogoTesoreria() {
  const medios = useConsulta(senal => api.mediosPago(senal), [], {
    temas: ['tesoreria'],
  })
  const conceptos = useConsulta(senal => api.conceptosCobrables(senal), [], {
    temas: ['tesoreria'],
  })

  return {
    /* Con el de Izipay solo se registran los pagos que entran por la
       pasarela; caja no lo elige a mano. */
    medios: (medios.datos ?? []).filter(m => m.codigo !== 'izipay'),
    conceptos: conceptos.datos ?? [],
    cargando: medios.cargando || conceptos.cargando,
    refrescando: medios.refrescando || conceptos.refrescando,
    error: medios.error ?? conceptos.error,
    recargar: () => {
      medios.recargar()
      conceptos.recargar()
    },
  }
}

/**
 * Cuentas, billeteras y pasarela con que pagan las familias.
 *
 * Las llaves privadas de Izipay no vienen: el servidor solo dice si están
 * cargadas. Guardar devuelve el estado nuevo, que reemplaza al anterior.
 */
export function useAjustesCobro() {
  const consulta = useConsulta(senal => api.ajustesCobro(senal), [], { temas: ['tesoreria'] })
  const guardar = useCallback(
    async (cambios: CambiosAjustesCobro) => {
      const nuevo = await api.guardarAjustesCobro(cambios)
      consulta.recargar()
      return nuevo
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [consulta.recargar]
  )
  return {
    ajustes: consulta.datos,
    cargando: consulta.cargando,
    error: consulta.error,
    recargar: consulta.recargar,
    guardar,
  }
}

/** Las escrituras de caja: cobrar, cargar un concepto y darlo de alta. */
export function useAccionesPagos() {
  const registrar = useCallback(
    (datos: {
      matriculaId: string
      monto: number
      medioPagoId: string
      referencia?: string
      pagadoEn?: string
      idempotencyKey: string
    }) => api.registrarPago(datos),
    []
  )

  const asignarCargo = useCallback(
    (datos: Parameters<typeof api.asignarCargo>[0]) => api.asignarCargo(datos),
    []
  )

  const asignarCargoATodos = useCallback(
    (datos: Parameters<typeof api.asignarCargoMasivo>[0]) =>
      api.asignarCargoMasivo(datos),
    []
  )

  const editarCargo = useCallback(
    (id: string, datos: { monto?: number; venceEn?: string }) => api.editarCargo(id, datos),
    []
  )

  const crearConcepto = useCallback(
    (datos: {
      nombre: string
      periodicidad: 'mensual' | 'anual' | 'unica'
      montoBase: number
    }) => api.crearConcepto(datos),
    []
  )

  const editarConcepto = useCallback(
    (id: string, datos: { nombre?: string; montoBase?: number }) =>
      api.editarConcepto(id, datos),
    []
  )

  const crearMedio = useCallback((nombre: string) => api.crearMedioPago(nombre), [])
  const eliminarMedio = useCallback((id: string) => api.eliminarMedioPago(id), [])
  const anularPago = useCallback((id: string) => api.anularPago(id), [])

  return {
    registrar,
    anularPago,
    crearMedio,
    eliminarMedio,
    asignarCargo,
    asignarCargoATodos,
    editarCargo,
    crearConcepto,
    editarConcepto,
  }
}

/**
 * Las ocho listas del panel de tesorería.
 *
 * Una consulta por lista y no una que las traiga todas: el panel enseña una a
 * la vez, cada una responde a una pregunta distinta —qué entró, qué falta, qué
 * venció— y el servidor las sabe por separado. Antes eran filas de muestra
 * escritas en el portal, con alumnos llamados «Alumno 1».
 */
export function usePanelTesoreria() {
  const recientes = useConsulta(senal => api.pagosRecientes(30, senal), [], {
    temas: ['tesoreria'],
  })
  const pendientes = useConsulta(senal => api.cargosPendientes(30, senal), [], {
    temas: ['tesoreria'],
  })
  const vencidos = useConsulta(senal => api.cargosVencidos(30, senal), [], {
    temas: ['tesoreria'],
  })
  const comprobantes = useConsulta(senal => api.comprobantes(30, senal), [], {
    temas: ['tesoreria'],
  })
  const conceptos = useConsulta(senal => api.recaudacionPorConcepto(senal), [], {
    temas: ['tesoreria'],
  })
  const medios = useConsulta(senal => api.recaudacionPorMedio(senal), [], {
    temas: ['tesoreria'],
  })
  const becas = useConsulta(senal => api.becasAsignadas(senal), [], {
    temas: ['tesoreria'],
  })
  const recaudacion = useConsulta(senal => api.recaudacion(senal), [], {
    temas: ['tesoreria'],
  })

  const partes = [
    recientes,
    pendientes,
    vencidos,
    comprobantes,
    conceptos,
    medios,
    becas,
    recaudacion,
  ]

  /** Relee las ocho: un cobro o una beca mueven varias a la vez. */
  const recargar = () => partes.forEach(p => p.recargar())

  return {
    recientes: recientes.datos ?? [],
    pendientes: pendientes.datos ?? [],
    vencidos: vencidos.datos ?? [],
    comprobantes: comprobantes.datos ?? [],
    conceptos: conceptos.datos ?? [],
    medios: medios.datos ?? [],
    becas: becas.datos ?? [],
    recaudacion: recaudacion.datos ?? [],
    cargando: partes.some(p => p.cargando),
    refrescando: partes.some(p => p.refrescando),
    error: partes.find(p => p.error)?.error ?? null,
    recargar,
  }
}

/** El catálogo de becas, con cuántas matrículas tiene cada una. */
export function useBecas() {
  const consulta = useConsulta(senal => api.becas(senal), [], {
    temas: ['tesoreria'],
  })
  return { ...consulta, becas: consulta.datos ?? [] }
}

/** Las escrituras de becas: crear una del catálogo, asignarla, editarla y quitarla. */
export function useAccionesBecas() {
  const crear = useCallback(
    (datos: { nombre: string; descuentoPct: number; descripcion?: string }) =>
      api.crearBeca(datos),
    []
  )

  /* Asignar rehace los cargos de la vigencia que nadie pagó todavía, así que
     devuelve cuántos tocó: es lo que la pantalla confirma. */
  const asignar = useCallback(
    (datos: {
      matriculaId: string
      becaId: string
      desde: string
      hasta?: string
      resolucion?: string
    }) => api.asignarBeca(datos),
    []
  )

  const editar = useCallback(
    (
      becaAsignadaId: string,
      datos: { becaId: string; desde: string; hasta?: string; resolucion?: string }
    ) => api.editarBeca(becaAsignadaId, datos),
    []
  )

  const quitar = useCallback((becaAsignadaId: string) => api.quitarBeca(becaAsignadaId), [])

  return { crear, asignar, editar, quitar }
}

/**
 * El reporte de pagos por alumno.
 *
 * Se arma con la cobranza real, la misma vista que alimenta el tablero: así
 * el total de deuda de esta pantalla y el de la portada no pueden discrepar,
 * que es lo que pasa cuando cada una hace su propia cuenta.
 */
export interface AlumnoReportePanel {
  id: string
  matriculaId: string
  nombre: string
  avatarUrl: string | null
  email: string
  aula: string
  nivel: NivelPanel
  apoderado: string
  desde: number
  emitidas: number
  pagos: number
  impagas: number
  ultimoPago: string
  ultimoPagoOrden: number
  deuda: number
  beca: boolean
  estado: 'Al día' | 'Con deuda'
  /** Salió del aula pero todavía debe: se le puede cobrar, no becar. */
  retirada: boolean
}

export function useReportePagos() {
  const { filas, cargando, refrescando, error, recargar } = useCobranza()
  const ahora = useAhora()
  const anio = ahora.getFullYear()

  /* La pensión media sirve para convertir soles en «cuotas», que es como la
     pantalla cuenta: sin ella habría que traer los cargos de cada alumno. */
  const tablero = useConsulta(senal => api.tablero(senal), [], {
    temas: ['tesoreria', 'matricula', 'personas', 'asistencia'],
  })
  const pension = tablero.datos?.pensionPromedio || 1

  const alumnos: AlumnoReportePanel[] = filas.map(f => {
    const cuotas = Math.round(f.deuda / pension)
    return {
      id: f.alumnoId,
      matriculaId: f.matriculaId,
      nombre: f.alumno,
      avatarUrl: f.avatarUrl,
      email: f.email,
      aula: f.aula,
      nivel: f.nivel as NivelPanel,
      apoderado: '—',
      desde: anio,
      emitidas: Math.round((f.pagado + f.deuda) / pension),
      pagos: Math.round(f.pagado / pension),
      impagas: cuotas,
      ultimoPago: f.venceMasAntiguo
        ? new Date(f.venceMasAntiguo).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: 'short',
          })
        : '—',
      ultimoPagoOrden: f.venceMasAntiguo ? new Date(f.venceMasAntiguo).getTime() : 0,
      deuda: f.deuda,
      beca: f.becaPct > 0,
      estado: f.deuda > 0 ? 'Con deuda' : 'Al día',
      retirada: f.retirada,
    }
  })

  return {
    alumnos,
    cargando: cargando || tablero.cargando,
    refrescando: refrescando || tablero.refrescando,
    error: error ?? tablero.error,
    recargar,
  }
}

/** La ficha personal de un alumno, tal como la registra el colegio. */
export function useFichaAlumno(alumnoId: string | undefined) {
  const consulta = useConsulta(
    senal => (alumnoId ? api.fichaDe(alumnoId, senal) : Promise.resolve(null)),
    [alumnoId],
    { temas: ['personas', 'matricula'] }
  )
  const f = consulta.datos
  const principal = f?.apoderados[0]

  return {
    ...consulta,
    ficha: {
      codigo: f?.codigo ?? '—',
      dni: f?.docNumero ?? 'No registrado',
      tipoDocumento: f?.docTipo ?? null,
      correo: f?.email ?? 'No registrado',
      telefonoAlumno: f?.telefono ?? 'No registrado',
      nacimiento: f?.fechaNacimiento
        ? new Date(f.fechaNacimiento).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'No registrada',
      direccion: f?.direccion ?? 'No registrada',
      distrito: '',
      apoderado: principal?.nombre ?? null,
      /* El servidor guarda el valor —«madre»—; la ficha lo usa de rótulo. */
      parentesco: principal?.parentesco
        ? (PARENTESCOS.find(p => p.valor === principal.parentesco)?.etiqueta ?? principal.parentesco)
        : null,
      telefonoApoderado: principal?.telefono ?? 'No registrado',
      correoApoderado: principal?.email ?? 'No registrado',
      matricula: f?.grado && f.seccion ? `${f.grado} ${f.seccion}` : '—',
    },
  }
}

/**
 * Las cuotas de un alumno: lo que debe y lo que ya pagó, en una sola lista.
 *
 * Son dos endpoints porque son dos preguntas —el saldo se consulta mucho más
 * que el historial completo— y se unen aquí, que es donde la pantalla las
 * necesita juntas: una fila por cuota, pagada o no.
 */
export interface CuotaPanel {
  id: string
  concepto: string
  periodo: string
  vence: string
  pagadoEl: string | null
  medio: string | null
  comprobante: string | null
  comprobanteId: string | null
  monto: number
  /** Lo necesario para corregir el cargo: importe sin beca, su descuento, lo
   *  ya pagado y el vencimiento como día. */
  montoBruto: number
  descuento: number
  pagado: number
  venceDia: string
  estado: 'Pagado' | 'Pendiente' | 'Próximo'
  anio: number
  mes: number
  orden: number
}

const MES3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']

export function usePagosDeAlumno(matriculaId: string | undefined) {
  const ahora = useAhora()

  const cuenta = useConsulta(
    senal => (matriculaId ? api.estadoCuenta(matriculaId, senal) : Promise.resolve(null)),
    [matriculaId],
    { temas: ['tesoreria'] }
  )
  const historial = useConsulta(
    senal => (matriculaId ? api.historialPagos(matriculaId, senal) : Promise.resolve([])),
    [matriculaId],
    { temas: ['tesoreria'] }
  )

  const pagos = historial.datos ?? []

  const cuotas: CuotaPanel[] = (cuenta.datos?.cargos ?? []).map(c => {
    const vence = new Date(c.venceEn)
    const pagado = c.saldo <= 0
    /* El pago que cubrió este cargo se busca por concepto y monto: el estado
       de cuenta no devuelve qué pago lo saldó, y pedirlo sería una consulta
       más por cada fila de la tabla. */
    const suPago = pagado ? pagos.find(p => p.concepto.includes(c.concepto)) : undefined

    return {
      id: c.id,
      concepto: c.concepto,
      periodo: c.periodoMes
        ? `${MES3[new Date(c.periodoMes).getMonth()]} ${new Date(c.periodoMes).getFullYear()}`
        : '—',
      vence: vence.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      pagadoEl: suPago
        ? new Date(suPago.pagadoEn).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : null,
      medio: suPago?.medio ?? null,
      comprobante: suPago?.comprobante ?? null,
      comprobanteId: suPago?.comprobanteId ?? null,
      monto: c.montoNeto,
      montoBruto: c.monto,
      descuento: c.descuento,
      pagado: c.pagado,
      venceDia: c.venceDia,
      estado: pagado
        ? ('Pagado' as const)
        : vence < ahora
          ? ('Pendiente' as const)
          : ('Próximo' as const),
      anio: vence.getFullYear(),
      mes: vence.getMonth(),
      orden: vence.getTime(),
    }
  })

  return {
    cuotas: cuotas.sort((a, b) => b.orden - a.orden),
    deudaTotal: cuenta.datos?.deudaTotal ?? 0,
    pagos,
    cargando: cuenta.cargando || historial.cargando,
    refrescando: cuenta.refrescando || historial.refrescando,
    error: cuenta.error ?? historial.error,
    recargar: cuenta.recargar,
  }
}

/**
 * La libreta detallada de un alumno.
 *
 * El mismo endpoint que usan el portal de alumnos y el de padres: tres
 * pantallas, una sola fuente, y los promedios no pueden discrepar.
 */
export function useDetalleNotasAlumno(alumnoId: string | undefined, periodoId?: string) {
  const { actual } = usePeriodos()
  /* El bimestre elegido en pantalla; sin elegir, el que está en curso. */
  const periodo = periodoId ?? actual?.id

  const consulta = useConsulta(
    senal =>
      alumnoId && periodo ? api.detalleNotas(alumnoId, periodo, senal) : Promise.resolve([]),
    [alumnoId, periodo],
    { temas: ['calificacion'] }
  )

  return { ...consulta, cursos: consulta.datos ?? [] }
}
