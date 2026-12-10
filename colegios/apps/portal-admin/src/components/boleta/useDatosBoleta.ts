import { useCallback, useMemo } from 'react'
import {
  api,
  periodoVigente,
  ROTULO_PERIODO,
  useAhora,
  useConsulta,
  type DetalleCurso,
  type DiaDeAlumno,
  type FichaAlumno,
  type FilaNomina,
  type Periodo,
} from '@kooaly/api'
import { logroDe, promedio } from '../../data/notas'
import { useAreas } from '../../datos'
import { useInstitucion } from '../../institucion/contexto'
import {
  conductaVacia,
  INSTITUCION,
  RUTA_ESCUDO,
  type AreaBoleta,
  type DatosBoleta,
  type FilaAsistencia,
  type Logro,
  type PorBimestre,
} from './modelo'

/* ────────────────────────────────────────────────────────────
   De la API al JSON de la boleta.

   Todo lo que la boleta muestra sale de endpoints que ya
   existían; no hay uno propio para esto. Son cinco lecturas:
   el año con sus bimestres, la ficha del alumno, la nómina de
   su aula —para el número de orden—, y las notas y la
   asistencia de cada bimestre que ya empezó.

   Lo que el backend todavía no guarda sale vacío, no
   inventado: la conducta, los comentarios de la tutora y la
   situación final de cada área. La firma de dirección viene de
   Configuración institucional; la boleta se actualiza al guardarla.
   ──────────────────────────────────────────────────────────── */

/** Un valor por cada periodo del año. */
const vacio = <T,>(valor: T, cantidad: number): PorBimestre<T> =>
  Array.from({ length: cantidad }, () => valor)

/** Los bimestres que ya empezaron, en orden. Los que no, no se piden. */
function empezados(periodos: Periodo[], hoy: string): Periodo[] {
  return [...periodos].filter(p => p.iniciaEn <= hoy).sort((a, b) => a.numero - b.numero)
}

/**
 * Las áreas con sus asignaturas y competencias, juntando los cuatro bimestres.
 *
 * La API responde bimestre por bimestre; la boleta los pone uno al lado del
 * otro. Se recorren en orden y cada competencia se ubica por su id, así una
 * competencia que solo tiene nota en el II sigue en su sitio y con el I vacío.
 * El orden de áreas y asignaturas es el de la primera vez que aparecen.
 */
function armarAreas(
  porBimestre: (DetalleCurso[] | null)[],
  ordenDeAreas: readonly string[]
): AreaBoleta[] {
  type Asig = { nombre: string; competencias: Map<string, { descripcion: string; notas: PorBimestre<Logro> }> }
  const areas = new Map<string, Map<string, Asig>>()

  porBimestre.forEach((cursos, b) => {
    for (const curso of cursos ?? []) {
      /* Un curso sin área es su propia área: así no queda una fila huérfana. */
      const nombreArea = (curso.areaNombre || curso.cursoNombre).toLocaleUpperCase('es-PE')
      const asignaturas = areas.get(nombreArea) ?? new Map<string, Asig>()
      areas.set(nombreArea, asignaturas)

      const asig = asignaturas.get(curso.cursoId) ?? {
        nombre: curso.cursoNombre.toLocaleUpperCase('es-PE'),
        competencias: new Map(),
      }
      asignaturas.set(curso.cursoId, asig)

      for (const comp of curso.competencias) {
        const fila = asig.competencias.get(comp.id) ?? {
          descripcion: comp.descripcion,
          notas: vacio<Logro>(null, porBimestre.length),
        }
        /* La nota de una competencia es el logro del promedio de sus
           criterios: la misma cuenta que ya usan la libreta del alumno y la
           del portal de padres, para que los tres papeles digan lo mismo. */
        fila.notas[b] = logroDe(promedio(comp.criterios.map(c => c.nota)))?.sigla ?? null
        asig.competencias.set(comp.id, fila)
      }
    }
  })

  /* Las áreas van en el orden que el colegio les dio en Configuración; una
     que no está en el catálogo —un curso sin área— va al final. `sort` es
     estable: entre esas se conserva el orden de aparición. */
  const lugar = (nombre: string) => {
    const i = ordenDeAreas.indexOf(nombre)
    return i < 0 ? Number.MAX_SAFE_INTEGER : i
  }

  return [...areas]
    .map(([nombre, asignaturas]) => ({
      nombre,
      situacionFinal: null,
      asignaturas: [...asignaturas.values()]
        .map(a => ({ nombre: a.nombre, competencias: [...a.competencias.values()] }))
        /* Una asignatura sin competencias no tiene qué mostrar en la boleta. */
        .filter(a => a.competencias.length > 0),
    }))
    .filter(a => a.asignaturas.length > 0)
    .sort((a, b) => lugar(a.nombre) - lugar(b.nombre))
}

/**
 * La tabla de asistencias y tardanzas, contada por **día**.
 *
 * Por día y no por clase: un día que el alumno faltó es una falta, no seis
 * —una por cada clase de esa jornada—. Es el mismo criterio del resumen de
 * asistencia del portal del alumno.
 */
function armarAsistencia(
  porBimestre: (DiaDeAlumno[] | null)[],
  bimestre: number
): FilaAsistencia[] {
  const contar = (estados: DiaDeAlumno['estado'][]) =>
    porBimestre.map(dias =>
      dias === null ? null : dias.filter(d => estados.includes(d.estado)).length
    ) as PorBimestre<number | null>

  /* En el modelo un cero se escribe con guion: «no hubo», que no es lo
     mismo que la celda vacía de un bimestre que todavía no llegó. */
  const conGuion = (v: number | null) => (v === 0 ? '-' : v)

  const fila = (concepto: string, cuentas: PorBimestre<number | null>): FilaAsistencia => {
    const suma = cuentas.reduce<number>((t, v) => t + (v ?? 0), 0)
    return {
      concepto,
      valores: cuentas.map(conGuion) as FilaAsistencia['valores'],
      /* El total es del año: como la N.F. y la situación final, se llena en
         la boleta del último periodo y no antes. */
      total: bimestre === porBimestre.length ? conGuion(suma) : null,
    }
  }

  /* `parcial` es que vino pero se perdió alguna clase: estuvo presente ese
     día. La tardanza justificada no existe en el registro de asistencia —la
     tardanza no se justifica—, así que va con guion en los bimestres
     registrados. */
  const registrados = porBimestre.map(d => (d === null ? null : 0)) as PorBimestre<number | null>

  return [
    fila('Presente', contar(['asistio', 'parcial'])),
    fila('Tardanza Injustificada', contar(['tardanza'])),
    fila('Tardanza Justificada', registrados),
    fila('Falta Injustificada', contar(['falta'])),
    fila('Falta Justificada', contar(['justificado'])),
  ]
}

type ContextoBoleta = {
  institucion: DatosBoleta['institucion']
  anio: number
  cantidad: number
  rotulo: DatosBoleta['periodos']
  periodos: Periodo[]
  hoy: string
  salon: string
  ordenDeAreas: readonly string[]
}

/**
 * Une las lecturas de un alumno en el contrato que consume una plantilla.
 *
 * Queda fuera del hook para que la emisión de un aula pueda usar exactamente
 * la misma transformación, sin montar un componente por cada estudiante.
 */
function construirDatosBoleta({
  contexto,
  ficha,
  nomina,
  notas,
  asistencia,
  comentarios,
  bimestre,
}: {
  contexto: ContextoBoleta
  ficha: FichaAlumno
  nomina: FilaNomina[]
  notas: (DetalleCurso[] | null)[]
  asistencia: (DiaDeAlumno[] | null)[]
  comentarios: { numero: number; comentario: string }[]
  bimestre: number
}): DatosBoleta {
  /* El número de orden es el puesto en la nómina por apellidos, que es
     como el colegio numera la lista del aula. */
  const orden = [...nomina]
    .sort(
      (a, b) =>
        a.apellidos.localeCompare(b.apellidos, 'es') || a.nombres.localeCompare(b.nombres, 'es')
    )
    .findIndex(fila => fila.alumnoId === ficha.alumnoId)

  return {
    institucion: contexto.institucion,
    anio: contexto.anio,
    nivel: ficha.nivel ?? '',
    bimestre,
    periodos: contexto.rotulo,
    alumno: {
      codigo: ficha.codigo,
      apellidos: ficha.apellidos,
      nombres: ficha.nombres,
      salon: contexto.salon,
      orden: orden >= 0 ? orden + 1 : null,
    },
    areas: armarAreas(notas, contexto.ordenDeAreas),
    conducta: conductaVacia(contexto.cantidad),
    asistencia: armarAsistencia(asistencia, bimestre),
    comentarios: vacio('', contexto.cantidad).map(
      (_, i) => comentarios.find(c => c.numero === i + 1)?.comentario ?? ''
    ),
    firmas: { tutora: ficha.tutor, director: contexto.institucion.director },
  }
}

async function cargarNotasDeAlumno(
  alumnoId: string,
  periodos: Periodo[],
  cantidad: number,
  senal?: AbortSignal
): Promise<(DetalleCurso[] | null)[]> {
  const lista: (DetalleCurso[] | null)[] = vacio(null, cantidad)
  const respuestas = await Promise.all(periodos.map(p => api.detalleNotas(alumnoId, p.id, senal)))
  periodos.forEach((p, i) => (lista[p.numero - 1] = respuestas[i] ?? []))
  return lista
}

async function cargarAsistenciaDeAlumno(
  alumnoId: string,
  periodos: Periodo[],
  cantidad: number,
  hoy: string,
  senal?: AbortSignal
): Promise<(DiaDeAlumno[] | null)[]> {
  const lista: (DiaDeAlumno[] | null)[] = vacio(null, cantidad)
  const respuestas = await Promise.all(
    periodos.map(p =>
      /* El periodo en curso se cuenta hasta hoy: los días que faltan no son faltas. */
      api.diasDeAsistencia(alumnoId, p.iniciaEn, p.terminaEn < hoy ? p.terminaEn : hoy, senal)
    )
  )
  periodos.forEach((p, i) => (lista[p.numero - 1] = respuestas[i] ?? []))
  return lista
}

/**
 * Los datos de la boleta de un alumno, listos para la plantilla.
 *
 * `bimestre` nulo es «el vigente»; devuelve también cuál quedó elegido y los
 * que ya empezaron, que es lo que ofrece el selector del panel.
 */
export function useDatosBoleta(
  alumnoId: string | undefined,
  salon: string,
  bimestreElegido: number | null
) {
  const ahora = useAhora()
  const hoy = ahora.toISOString().slice(0, 10)

  const anio = useConsulta(senal => api.anioActivo(senal), [], { temas: ['institucion'] })

  /* El nombre y el logo del colegio, y el orden de sus áreas: si cambian en
     Configuración, la boleta abierta se rehace con lo nuevo. */
  const institucion = useInstitucion()
  const catalogo = useAreas()
  const ordenDeAreas = useMemo(
    () => catalogo.areas.map(a => a.nombre.toLocaleUpperCase('es-PE')),
    [catalogo.areas]
  )
  const periodos = useMemo(
    () => empezados(anio.datos?.periodos ?? [], hoy),
    [anio.datos, hoy]
  )
  const claveBimestres = periodos.map(p => p.id).join(',')
  /* Cuántas columnas lleva la libreta: todos los periodos del año, no solo
     los que empezaron —los que faltan salen vacíos, como en el modelo—. */
  const cantidad = anio.datos?.periodos.length || 4
  const rotulo = ROTULO_PERIODO[anio.datos?.anio.tipoPeriodo ?? 'bimestre']

  const ficha = useConsulta(
    senal => (alumnoId ? api.fichaDe(alumnoId, senal) : Promise.resolve(null)),
    [alumnoId],
    { temas: ['personas', 'matricula'] }
  )
  const aulaId = ficha.datos?.aulaId ?? null

  const nomina = useConsulta(
    senal => (aulaId ? api.nomina(aulaId, senal) : Promise.resolve([])),
    [aulaId],
    { temas: ['matricula', 'personas'] }
  )

  /* Una consulta para los cuatro bimestres y no cuatro consultas: así la
     boleta tiene un solo «cargando» y no se pinta a pedazos. */
  const notas = useConsulta(
    senal =>
      alumnoId ? cargarNotasDeAlumno(alumnoId, periodos, cantidad, senal) : Promise.resolve(vacio(null, cantidad)),
    [alumnoId, claveBimestres, cantidad],
    { temas: ['calificacion'] }
  )

  const asistencia = useConsulta(
    senal =>
      alumnoId
        ? cargarAsistenciaDeAlumno(alumnoId, periodos, cantidad, hoy, senal)
        : Promise.resolve(vacio(null, cantidad)),
    [alumnoId, claveBimestres, cantidad, hoy],
    { temas: ['asistencia'] }
  )

  /* Los comentarios de la tutora, de la tabla única que escribe el tutor
     desde su portal. Uno por periodo; el que no existe sale en blanco. */
  const comentarios = useConsulta(
    senal => (alumnoId ? api.comentariosDeAlumno(alumnoId, senal) : Promise.resolve([])),
    [alumnoId],
    { temas: ['calificacion'] }
  )

  const vigente = periodoVigente(periodos, ahora)?.numero ?? 1
  const bimestre = (
    bimestreElegido && periodos.some(p => p.numero === bimestreElegido) ? bimestreElegido : vigente
  )

  const contexto = useMemo<ContextoBoleta | null>(() => {
    if (!anio.datos || institucion.bajandoLogo) return null
    return {
      institucion: {
        tipo: INSTITUCION.tipo,
        nombre: (institucion.datos?.nombre || INSTITUCION.nombre).toLocaleUpperCase('es-PE'),
        director: institucion.datos?.directorNombre ?? null,
        escudo: institucion.logo ?? RUTA_ESCUDO,
      },
      anio: anio.datos.anio.anio,
      cantidad,
      rotulo: { cantidad, ...rotulo },
      periodos,
      hoy,
      salon,
      ordenDeAreas,
    }
  }, [anio.datos, institucion.bajandoLogo, institucion.datos, institucion.logo, cantidad, rotulo, periodos, hoy, salon, ordenDeAreas])

  const datos: DatosBoleta | null = useMemo(() => {
    if (!ficha.datos || !contexto || !notas.datos || !asistencia.datos || !comentarios.datos) return null
    return construirDatosBoleta({
      contexto,
      ficha: ficha.datos,
      nomina: nomina.datos ?? [],
      notas: notas.datos,
      asistencia: asistencia.datos,
      comentarios: comentarios.datos,
      bimestre,
    })
  }, [ficha.datos, contexto, notas.datos, asistencia.datos, comentarios.datos, nomina.datos, bimestre])

  /**
   * Lee una boleta adicional solo cuando el lote la necesita. El llamador las
   * pide de una en una; así no se acumulan respuestas de un salón entero en
   * la memoria del navegador.
   */
  const cargarDatosDeAlumno = useCallback(
    async (otroAlumnoId: string, senal?: AbortSignal): Promise<DatosBoleta> => {
      if (!contexto) throw new Error('Todavía no están listos los datos institucionales.')
      const [otraFicha, otrasNotas, otraAsistencia, otrosComentarios] = await Promise.all([
        api.fichaDe(otroAlumnoId, senal),
        cargarNotasDeAlumno(otroAlumnoId, contexto.periodos, contexto.cantidad, senal),
        cargarAsistenciaDeAlumno(
          otroAlumnoId,
          contexto.periodos,
          contexto.cantidad,
          contexto.hoy,
          senal
        ),
        api.comentariosDeAlumno(otroAlumnoId, senal),
      ])
      if (!otraFicha) throw new Error('No se encontró la ficha del alumno.')
      return construirDatosBoleta({
        contexto,
        ficha: otraFicha,
        nomina: nomina.datos ?? [],
        notas: otrasNotas,
        asistencia: otraAsistencia,
        comentarios: otrosComentarios,
        bimestre,
      })
    },
    [contexto, nomina.datos, bimestre]
  )

  /* No se debe intentar crear un ZIP vacío. Además de no tener utilidad,
     esa llamada terminaba convirtiendo una nómina aún fallida o vacía en un
     mensaje genérico de error en el panel. */
  const alumnosDelAula = nomina.datos ?? []

  return {
    datos,
    bimestre,
    /** Los periodos que ya empezaron: los únicos que tiene sentido emitir. */
    disponibles: periodos.map(p => p.numero),
    /** Cuántos periodos tiene el año y cómo se llaman. */
    total: cantidad,
    rotulo,
    alumnosDelAula,
    cargarDatosDeAlumno,
    listoParaLote: Boolean(
      contexto && aulaId && !nomina.cargando && !nomina.error && alumnosDelAula.length > 0
    ),
    cargando:
      anio.cargando ||
      ficha.cargando ||
      notas.cargando ||
      asistencia.cargando ||
      institucion.cargando ||
      institucion.bajandoLogo ||
      catalogo.cargando,
    refrescando:
      ficha.refrescando ||
      nomina.refrescando ||
      notas.refrescando ||
      asistencia.refrescando ||
      comentarios.refrescando,
    error: anio.error ?? ficha.error ?? notas.error ?? asistencia.error ?? nomina.error,
    recargar: () => {
      ficha.recargar()
      nomina.recargar()
      notas.recargar()
      asistencia.recargar()
      comentarios.recargar()
    },
  }
}
