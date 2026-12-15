import { Fragment, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import AvisoTutoria from '../../components/tutoria/AvisoTutoria'
import ConfirmacionOtpModal from '../../components/calificaciones/ConfirmacionOtpModal'
import { areaThemes, type Curso } from '../../data/cursos'
import { useCursos } from '../../datos'
import {
  NOTA_APROBATORIA,
  NOTA_MAXIMA,
  claseLogro,
  etiquetaNota,
  iniciales,
  logroDe,
  nombreCompleto,
  promedioCompetencia,
  promedioCurso,
  type Competencia,
  type Estudiante,
  type Notas,
  type Seccion,
} from '../../data/calificaciones'
import { MatrizNotasEsqueleto } from '../../components/esqueletos/Calificaciones'
import {
  api,
  Esqueleto,
  EstadoCarga,
  mensajeAmable,
  useAccion,
  useRefrescoVisible,
  useRotuloPeriodo,
  useSesion,
  useUrlAvatar,
} from '@kooaly/api'
import { useMatrizDeSeccion, usePeriodos } from '../../datos'
import { escribirBorradores, leerBorradores, type Borrador } from '../../datos/borradorNotas'
import './calificaciones.css'

/* ────────────────────────────────────────────────────────────
   Calificaciones: una tabla por curso y sección. Las columnas
   son las competencias del curso, cada una abierta en sus
   criterios; el docente escribe la nota en la celda y los
   promedios se recalculan solos.

   La estructura de columnas también se edita desde acá: cada
   cabecera lleva sus propios controles y el pie abre una
   competencia nueva.
   ──────────────────────────────────────────────────────────── */

/** Qué se está por eliminar, mientras la confirmación está abierta. */
type Baja =
  | { tipo: 'competencia'; id: string; label: string; criterios: number }
  | { tipo: 'criterio'; id: string; label: string }

export default function CalificacionesPage() {
  const { cursos, cargando: cargandoCursos } = useCursos()
  const [params, setParams] = useSearchParams()

  /* El curso y la sección viven en la URL: así se puede compartir el enlace
     a una tabla concreta y el botón «atrás» vuelve a la anterior. */
  const curso = cursos.find(c => c.id === params.get('curso')) ?? cursos[0]

  /* Cada curso del docente es ya una asignación —un curso en un aula—, así
     que la «sección» es el propio curso: no hay un segundo nivel que elegir. */
  const secciones: Seccion[] = cursos.map(c => ({
    id: c.id,
    label: c.categoria,
    aula: c.categoria,
  }))
  const seccion = secciones.find(s => s.id === curso?.id) ?? secciones[0]

  /* El bimestre se elige, igual que el curso, y vive en la URL: cada nota se
     registra en el bimestre elegido y las de los otros no se tocan. Sin
     elegir, se abre el que está en curso. */
  const { periodos, actual } = usePeriodos()
  const periodo = periodos.find(p => p.id === params.get('bimestre')) ?? actual
  const rotuloPeriodo = useRotuloPeriodo().singular

  const {
    competencias: planApi,
    alumnos: filas,
    tareas,
    cargando,
    refrescando,
    error,
    recargar,
  } = useMatrizDeSeccion(curso?.id, periodo?.id)

  /* El servidor nombra los campos `descripcion`; la tabla los lee como
     `label`. Se traduce aquí, en el borde, y no se toca la tabla. */
  const plan: Competencia[] = planApi.map(c => ({
    id: c.id,
    label: c.descripcion,
    criterios: c.criterios.map(cr => ({ id: cr.id, label: cr.descripcion })),
  }))

  /* La nómina y las notas llegan juntas del servidor: son la misma consulta,
     una fila por alumno con su nota en cada criterio. */
  const nomina: Estudiante[] = filas.map(f => {
    const [nombres, ...resto] = f.nombre.split(' ')
    return {
      id: f.alumnoId,
      nombres,
      apellidos: resto.join(' '),
      codigo: f.codigo,
      foto: f.avatarUrl ?? undefined,
    }
  })

  const base: Notas = Object.fromEntries(filas.map(f => [f.alumnoId, f.notas]))

  /* El promedio y el logro oficiales —los que calcula el backend en
     `notas_periodo`— por alumno, para usarlos como fuente de verdad de la
     columna «Promedio» en vez del cálculo anidado por competencia/criterio,
     que ignora cualquier actividad calificada sin desglose de rúbrica. */
  const oficialPorAlumno = new Map(filas.map(f => [f.alumnoId, f]))

  /* Lo que el docente escribe queda en un borrador por grupo, así cambiar de
     sección y volver no pierde lo tecleado; no se guarda solo hasta que se
     aprieta «Guardar». La estructura, en cambio, es del curso entero: sus
     secciones comparten las mismas columnas. */
  /* Antes de la guarda todavía puede no haber curso: la clave se arma de
     forma segura para que los hooks de abajo se llamen igual en todos los
     renders, que es lo que React exige. */
  /* El bimestre entra en la clave: lo tecleado en el II no se mezcla con el
     III ni se manda a otro bimestre al cambiar de uno a otro. */
  const clave = `${curso?.id ?? ''}/${seccion?.id ?? ''}/${periodo?.id ?? ''}`

  /* El borrador vive también en el navegador del docente: si sale del
     portal o cierra la pestaña antes de guardar, al volver sus notas siguen
     ahí. Una nota guardada ya no se puede cambiar, así que nada sube solo:
     solo «Guardar» las manda al sistema. Cada docente tiene su propia clave. */
  const usuarioId = useSesion().usuario?.id ?? ''
  const [pendientes, setPendientes] = useState<Record<string, Borrador>>(() =>
    usuarioId ? leerBorradores(usuarioId) : {}
  )
  useEffect(() => {
    if (usuarioId) escribirBorradores(usuarioId, pendientes)
  }, [usuarioId, pendientes])
  const competencias = plan

  /* Una nota que llega del servidor —a mano o de calificar una entrega— dejó
     de ser un borrador: si seguía en el borrador porque otra pestaña o el
     propio guardado la registró, acá se limpia sola. Sin esto, una nota que
     ya se guardó bien podía quedar contada como pendiente para siempre.
     Con el borrador recuperado del navegador, además se descarta lo que ya
     no existe —un alumno que dejó el aula, un criterio borrado—: «Guardar»
     fallaría con eso. Solo con la tabla de este grupo ya cargada: mientras
     carga, la nómina vacía no quiere decir que no haya alumnos. */
  const listaParaLimpiar = !cargando && !refrescando && !error
  useEffect(() => {
    if (!listaParaLimpiar) return
    const alumnosVigentes = new Set(filas.map(f => f.alumnoId))
    const criteriosVigentes = new Set(planApi.flatMap(c => c.criterios.map(cr => cr.id)))
    setPendientes(prev => {
      const grupo = prev[clave]
      if (!grupo) return prev
      let cambio = false
      const siguiente: Borrador = {}
      for (const alumnoId in grupo) {
        if (!alumnosVigentes.has(alumnoId)) {
          cambio = true
          continue
        }
        const filaBase = base[alumnoId] ?? {}
        const filaLimpia: Record<string, number> = {}
        for (const criterioId in grupo[alumnoId]) {
          if (filaBase[criterioId] == null && criteriosVigentes.has(criterioId)) {
            filaLimpia[criterioId] = grupo[alumnoId][criterioId]
          } else cambio = true
        }
        if (Object.keys(filaLimpia).length) siguiente[alumnoId] = filaLimpia
      }
      if (!cambio) return prev
      return { ...prev, [clave]: siguiente }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, clave, listaParaLimpiar])

  const grupoPendiente = pendientes[clave] ?? {}
  const totalPendientes = Object.values(grupoPendiente).reduce(
    (s, f) => s + Object.keys(f).length,
    0
  )

  const [confirmacionNotasAbierta, setConfirmacionNotasAbierta] = useState(false)

  /** Guarda el lote solo después de consumir el OTP del docente. */
  const guardarConfirmado = async (codigo: string) => {
    if (!curso || !periodo) return
    const entradas = Object.entries(grupoPendiente).flatMap(([alumnoId, fila]) =>
      Object.entries(fila).map(([criterioId, nota]) => ({ alumnoId, criterioId, nota }))
    )
    if (!entradas.length) return

    const { autorizacion } = await api.verificarConfirmacionNotas({
      codigo,
      asignacionId: curso.id,
      periodoId: periodo.id,
    })

    const resultados = await Promise.allSettled(
      entradas.map(e =>
        api.registrarNotaManual({
          asignacionId: curso.id,
          alumnoId: e.alumnoId,
          criterioId: e.criterioId,
          periodoId: periodo.id,
          nota: e.nota,
          autorizacionOtp: autorizacion,
        })
      )
    )

    /* Lo que se guardó bien sale del borrador con el recargo de la matriz
       (el efecto de arriba lo limpia); lo que falló se queda para que el
       docente lo vea y decida. */
    const fallidas = new Set(
      resultados
        .map((r, i) => (r.status === 'rejected' ? `${entradas[i].alumnoId}:${entradas[i].criterioId}` : null))
        .filter((k): k is string => k !== null)
    )
    recargar()

    const primerFallo = resultados.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    )
    if (fallidas.size && primerFallo) throw primerFallo.reason
  }

  /** Encola el correo y abre la confirmación; Resend no bloquea esta vista. */
  const guardar = useAccion(async () => {
    if (!curso || !periodo || totalPendientes === 0) return
    await api.solicitarConfirmacionNotas()
    setConfirmacionNotasAbierta(true)
  })

  /* ── Estructura de columnas ─────────────────────────────────
     La rúbrica es del curso y vive en el servidor: crear, renombrar
     o borrar una competencia o un criterio se manda de una vez —sin
     borrador ni botón «Guardar»—, porque es lo mismo que ya ven
     administración y el alumno en cuanto se recarga la matriz.
     Va acá y no más abajo, junto a las demás funciones de esta
     sección: los hooks tienen que llamarse siempre, y más abajo hay
     una guarda que corta el render antes de llegar. */
  const estructura = useAccion(async (accion: () => Promise<void>) => {
    await accion()
    recargar()
  })

  /* Que las tareas calificadas cuenten o no para el promedio. Es del curso
     en esta sección, para todos los bimestres abiertos: el servidor rehace
     los promedios y la matriz se recarga sola cuando terminan. */
  const tareasEnPromedio = useAccion(async (incluir: boolean) => {
    if (!curso) return
    await api.cambiarTareasEnPromedio(curso.id, incluir)
    recargar()
  })

  /** Id de la columna cuyo título se está escribiendo. */
  const [renombrando, setRenombrando] = useState<string | null>(null)
  const [baja, setBaja] = useState<Baja | null>(null)

  /*
   * Cuándo se pinta la matriz en gris.
   *
   * Que administración toque una nota de esta sección hace releer la matriz.
   * Antes eso encendía `cargando` y la página entera se vaciaba; ahora el
   * gris se queda en la tabla —el encabezado y los selectores no se mueven— y
   * ni siquiera llega a verse si la respuesta es rápida.
   *
   * Con el docente escribiendo, en cambio, no se pinta nada: taparle la tabla
   * le quitaría el foco de la celda y escondería lo que todavía no guardó. En
   * ese caso la matriz se actualiza por debajo, en silencio.
   */
  const editando = totalPendientes > 0 || guardar.enCurso || estructura.enCurso
  const releyendo = useRefrescoVisible(refrescando && !editando)

  /*
   * Sin cursos no hay tabla. La guarda va aquí y no más arriba porque los
   * hooks tienen que llamarse siempre en el mismo orden: primero se pide todo,
   * y recién entonces se decide qué pintar.
   */
  if (!curso || !seccion) {
    return (
      <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
        <Sidebar />
        <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
          <div className="h-16 w-full shrink-0">
            <TopNavBar />
          </div>
          {/* Dos situaciones muy distintas caen en esta misma guarda. Que
              todavía no hayan llegado las clases es una espera, y se pinta la
              tabla en gris con los selectores en su sitio: al llegar, el
              contenido entra donde ya estaba el hueco. Que el docente no
              tenga cursos asignados no es una espera, y ahí sí corresponde el
              cartel, centrado y sin tabla detrás. */}
          {cargandoCursos ? (
            <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
              <div className="calificaciones-pagina">
                <Encabezado />

                {/* Los desplegables: sin cursos no tienen qué ofrecer. */}
                <div className="calificaciones-barra">
                  <div className="flex flex-wrap items-center gap-2">
                    <Esqueleto className="h-8 w-[260px] rounded-[8px]" />
                    <Esqueleto className="h-8 w-[170px] rounded-[8px]" />
                  </div>
                </div>

                <div className="calificaciones-cuerpo">
                  <MatrizNotasEsqueleto />
                </div>
              </div>
            </main>
          ) : (
            <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus clases" />
              {!error && (
                <p className="text-sm font-medium text-on-surface-variant">
                  Todavía no tenés cursos asignados este año.
                </p>
              )}
            </main>
          )}
        </div>
        <MobileNav />
      </div>
    )
  }

  /* Cambiar de curso o de sección conserva el bimestre elegido, y cambiar de
     bimestre conserva el curso: son elecciones independientes. */
  const conBimestre: Record<string, string> = periodo ? { bimestre: periodo.id } : {}
  const elegirCurso = (c: Curso) => setParams({ curso: c.id, seccion: c.id, ...conBimestre })
  const elegirSeccion = (s: Seccion) =>
    setParams({ curso: curso.id, seccion: s.id, ...conBimestre })
  const elegirBimestre = (b: { id: string }) =>
    setParams({ curso: curso.id, seccion: seccion.id, bimestre: b.id })

  /**
   * Escribe una nota en el borrador de la celda —todavía no se manda al
   * servidor—. Vacío la borra del borrador; el resto se acota a la escala.
   * Solo se llama sobre celdas sin nota puesta: una vez registrada, la celda
   * ya no admite este camino.
   */
  const escribirBorrador = (estudianteId: string, criterioId: string, texto: string) => {
    const limpio = texto.trim()
    setPendientes(prev => {
      const grupo = { ...(prev[clave] ?? {}) }
      const fila = { ...(grupo[estudianteId] ?? {}) }
      if (limpio === '') {
        delete fila[criterioId]
      } else {
        const n = Number(limpio)
        if (!Number.isFinite(n)) return prev
        fila[criterioId] = Math.min(NOTA_MAXIMA, Math.max(0, Math.round(n)))
      }
      if (Object.keys(fila).length) grupo[estudianteId] = fila
      else delete grupo[estudianteId]
      return { ...prev, [clave]: grupo }
    })
  }

  /** Abre una competencia al final y la deja lista para ponerle nombre. */
  const agregarCompetencia = () => {
    if (!curso) return
    void estructura.ejecutar(async () => {
      const nueva = await api.crearCompetencia({ cursoId: curso.cursoId, descripcion: 'Nueva competencia' })
      setRenombrando(nueva.id)
    })
  }

  /** Agrega un criterio al final de su competencia, también en modo edición. */
  const agregarCriterio = (competenciaId: string) => {
    void estructura.ejecutar(async () => {
      const nuevo = await api.crearCriterio({ competenciaId, descripcion: 'Nuevo criterio' })
      setRenombrando(nuevo.id)
    })
  }

  const renombrarCompetencia = (id: string, label: string) => {
    void estructura.ejecutar(() => api.editarCompetencia(id, { descripcion: label }))
  }

  const renombrarCriterio = (id: string, label: string) => {
    void estructura.ejecutar(() => api.editarCriterio(id, { descripcion: label }))
  }

  /** Aplica la baja que la confirmación tenía en espera. */
  const confirmarBaja = () => {
    if (!baja) return
    void estructura.ejecutar(async () => {
      if (baja.tipo === 'competencia') await api.borrarCompetencia(baja.id)
      else await api.borrarCriterio(baja.id)
      setBaja(null)
    })
  }

  const totalCriterios = competencias.reduce((s, k) => s + k.criterios.length, 0)

  /* Las tareas calificadas del bimestre van como un bloque más, después de
     las competencias. Sus notas salen de calificar cada tarea, así que acá
     solo se leen. Mientras no cuentan para el promedio, el bloque va
     atenuado: está para consultar, y el docente decide si lo suma. */
  const hayTareas = tareas.actividades.length > 0
  const bloqueTareas: Competencia = {
    id: 'tareas',
    label: 'Tareas calificadas',
    criterios: tareas.actividades.map(a => ({ id: a.id, label: a.titulo })),
  }
  const incluidas = tareas.incluidas
  /* Un bimestre cerrado ya emitió su libreta: su promedio no cambia, así
     que el interruptor no se ofrece mientras se mira uno. */
  const bimestreCerrado = Boolean(periodo?.cerradoEn)
  const atenuado = incluidas ? '' : 'opacity-55'

  /* Sin competencias ni tareas no hay segunda fila de cabecera, así que los
     títulos de los extremos no pueden abarcar dos. */
  const filasCabecera = competencias.length || hayTareas ? 2 : 1

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {/* La espera la cuenta el gris de la tabla; acá queda solo el
              fallo. Una franja que aparecía y desaparecía sobre el título
              empujaba la página al recargar y era la mitad del parpadeo. */}
          {error && (
            <div className="px-6 pt-6 sm:px-7">
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="las notas"
              />
            </div>
          )}
          <div className="calificaciones-pagina">
            {/* ── Encabezado, como el de «Tu Horario» ──────────────── */}
            <Encabezado conTareas={hayTareas} />

            {/* ── Curso, sección y bimestre; la escala y Guardar a la derecha ── */}
            <div className="calificaciones-barra">
              <div className="flex flex-wrap items-center gap-2">
              <Selector
                rotulo="Curso"
                opciones={cursos}
                valor={curso}
                onCambio={elegirCurso}
                etiqueta={c => c.titulo}
                ancho="min-w-[280px]"
                item={c => (
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        background: areaThemes[c.area]?.color ?? 'var(--color-primary)',
                      }}
                    />
                    <span className="truncate">{c.titulo}</span>
                  </span>
                )}
              />
              <Selector
                rotulo="Sección"
                opciones={secciones}
                valor={seccion}
                onCambio={elegirSeccion}
                etiqueta={s => s.label}
                ancho="min-w-[180px]"
                item={s => (
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate">{s.label}</span>
                    <span className="truncate text-[11px] font-normal text-on-surface-variant">
                      Aula {s.aula}
                    </span>
                  </span>
                )}
              />

              {periodo && (
                <Selector
                  rotulo={rotuloPeriodo}
                  opciones={periodos}
                  valor={periodo}
                  onCambio={elegirBimestre}
                  etiqueta={b => b.nombre}
                  ancho="min-w-[190px]"
                  item={b => (
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="truncate">{b.nombre}</span>
                      <span className="truncate text-[11px] font-normal text-on-surface-variant">
                        {b.id === actual?.id ? 'en curso' : b.cerradoEn ? 'cerrado' : ''}
                      </span>
                    </span>
                  )}
                />
              )}
              </div>

              <div className="calificaciones-barra-derecha">
              <span className="calificaciones-nota">
                Escala de 0 a {NOTA_MAXIMA} · Aprobado desde {NOTA_APROBATORIA}
              </span>
              {/* Solo asoma cuando hay algo sin enviar: nada que guardar, ningún botón. */}
              {totalPendientes > 0 && (
                <div className="flex flex-col items-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => void guardar.ejecutar()}
                    disabled={guardar.enCurso}
                    className="flex h-8 shrink-0 items-center justify-center rounded-[8px] bg-action px-4 text-[13px] font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {guardar.enCurso ? 'Guardando…' : 'Guardar'}
                  </button>
                  {guardar.error && (
                    <p className="max-w-[280px] text-right text-[11px] font-medium text-error">
                      {mensajeAmable(guardar.error)}
                    </p>
                  )}
                  {/* Que sepa que no se pierden, y que todavía no están en el sistema. */}
                  <p className="max-w-[300px] text-right text-[11px] leading-4 text-on-surface-variant">
                    {totalPendientes === 1 ? '1 nota sin guardar' : `${totalPendientes} notas sin guardar`}
                    {' · '}se conservan en este navegador hasta que las guardes.
                  </p>
                </div>
              )}
              </div>
            </div>

            {/* Solo si es tutor y el periodo cierra en siete días o menos. */}
            <AvisoTutoria />

            {/* ── Tabla ────────────────────────────────────────────── */}
            <div className="calificaciones-cuerpo">
            {(cargando && nomina.length === 0) || releyendo ? (
              <MatrizNotasEsqueleto competencias={Math.max(competencias.length, 1)} />
            ) : (
            /* Blanca, con filete gris y las esquinas del horario. */
            <div className="calificaciones-tabla">
              <div className="overflow-x-auto">
                <table className="w-full min-w-max border-separate border-spacing-0">
                  <thead>
                    {/* Fila 1: competencias, cada una abarcando sus criterios y el promedio */}
                    <tr>
                      <th
                        scope="col"
                        rowSpan={filasCabecera}
                        className="sticky left-0 z-20 h-[42px] min-w-[260px] border-b border-r border-outline-variant bg-[var(--cal-suave)] px-4 text-left align-middle text-[11px] font-semibold text-on-surface-variant"
                      >
                        Estudiante
                      </th>

                      {/* La primera competencia no lleva borde izquierdo: ya lo pone
                          la columna fija con su borde derecho. */}
                      {competencias.map((k, idx) => (
                        <th
                          key={k.id}
                          scope="colgroup"
                          /* Sus criterios más el promedio; sin criterios, la
                             columna de aviso ocupa el lugar de éstos. */
                          colSpan={(k.criterios.length || 1) + 1}
                          className={`group/col h-9 border-b border-outline-variant bg-[var(--cal-suave)] px-3 text-center text-[11px] font-semibold text-on-surface ${
                            idx > 0 ? 'border-l' : ''
                          }`}
                        >
                          <span className="flex min-w-0 items-center justify-center gap-1">
                            <Etiqueta
                              valor={k.label}
                              editando={renombrando === k.id}
                              onAbrir={() => setRenombrando(k.id)}
                              onCerrar={() => setRenombrando(null)}
                              onGuardar={label => renombrarCompetencia(k.id, label)}
                              anchoInput="w-48"
                              max={MAX_ETIQUETA_COMPETENCIA}
                            />
                            <Controles>
                              <BotonMini
                                icono={Pencil}
                                etiqueta={`Renombrar la competencia ${k.label}`}
                                onClick={() => setRenombrando(k.id)}
                              />
                              <BotonMini
                                icono={Plus}
                                etiqueta={`Añadir un criterio a ${k.label}`}
                                onClick={() => agregarCriterio(k.id)}
                              />
                              <BotonMini
                                icono={Trash2}
                                peligro
                                etiqueta={`Eliminar la competencia ${k.label}`}
                                onClick={() =>
                                  setBaja({
                                    tipo: 'competencia',
                                    id: k.id,
                                    label: k.label,
                                    criterios: k.criterios.length,
                                  })
                                }
                              />
                            </Controles>
                          </span>
                        </th>
                      ))}

                      {hayTareas && (
                        <th
                          scope="colgroup"
                          colSpan={tareas.actividades.length + 1}
                          className={`h-9 border-b border-l border-outline-variant px-3 text-center text-[11px] font-semibold ${
                            incluidas ? 'bg-[var(--cal-lila)] text-on-surface' : 'bg-[var(--cal-suave)] text-on-surface-variant'
                          }`}
                        >
                          <span className="flex min-w-0 items-center justify-center gap-2.5">
                            <span className={atenuado}>Tareas calificadas</span>
                            <InterruptorPromedio
                              activo={incluidas}
                              ocupado={tareasEnPromedio.enCurso}
                              deshabilitado={bimestreCerrado}
                              onCambio={incluir => void tareasEnPromedio.ejecutar(incluir)}
                            />
                          </span>
                        </th>
                      )}

                      <th
                        scope="col"
                        rowSpan={filasCabecera}
                        className="h-[42px] min-w-[104px] border-b border-l border-outline-variant bg-[var(--cal-suave)] px-4 text-center align-middle text-[11px] font-semibold text-on-surface-variant"
                      >
                        Promedio
                      </th>
                    </tr>

                    {/* Fila 2: los criterios y el promedio de cada competencia */}
                    {(competencias.length > 0 || hayTareas) && (
                      <tr>
                        {competencias.map((k, idx) => (
                          <Fragment key={k.id}>
                            {k.criterios.map((c, i) => (
                              <th
                                key={c.id}
                                scope="col"
                                className={`group/sub h-9 min-w-[96px] whitespace-nowrap border-b border-outline-variant bg-[var(--cal-suave)] px-2 text-center text-[11px] font-medium text-on-surface-variant ${
                                  i === 0 && idx > 0 ? 'border-l' : ''
                                }`}
                              >
                                <span className="flex min-w-0 items-center justify-center gap-0.5">
                                  <Etiqueta
                                    valor={c.label}
                                    editando={renombrando === c.id}
                                    onAbrir={() => setRenombrando(c.id)}
                                    onCerrar={() => setRenombrando(null)}
                                    onGuardar={label => renombrarCriterio(c.id, label)}
                                    anchoInput="w-28"
                                  />
                                  <Controles grupo="group-hover/sub:opacity-100">
                                    <BotonMini
                                      icono={Pencil}
                                      etiqueta={`Renombrar el criterio ${c.label}`}
                                      onClick={() => setRenombrando(c.id)}
                                    />
                                    <BotonMini
                                      icono={Trash2}
                                      peligro
                                      etiqueta={`Eliminar el criterio ${c.label}`}
                                      onClick={() =>
                                        setBaja({ tipo: 'criterio', id: c.id, label: c.label })
                                      }
                                    />
                                  </Controles>
                                </span>
                              </th>
                            ))}

                            {/* Competencia sin criterios: el hueco explica cómo llenarla */}
                            {k.criterios.length === 0 && (
                              <th
                                scope="col"
                                className={`h-9 whitespace-nowrap border-b border-outline-variant bg-[var(--cal-suave)] px-3 text-center text-[11px] font-normal italic text-on-surface-variant ${
                                  idx > 0 ? 'border-l' : ''
                                }`}
                              >
                                Sin criterios
                              </th>
                            )}

                            <th
                              scope="col"
                              className="h-9 min-w-[64px] whitespace-nowrap border-b border-l border-outline-variant/60 bg-[var(--cal-celeste)] px-3 text-center text-[11px] font-semibold text-primary"
                            >
                              Prom.
                            </th>
                          </Fragment>
                        ))}

                        {hayTareas && (
                          <>
                            {bloqueTareas.criterios.map((t, i) => (
                              <th
                                key={t.id}
                                scope="col"
                                title={t.label}
                                className={`h-9 min-w-[96px] max-w-[160px] border-b border-outline-variant bg-[var(--cal-suave)] px-2 text-center text-[11px] font-medium text-on-surface-variant ${
                                  i === 0 ? 'border-l' : ''
                                }`}
                              >
                                <span className={`block truncate ${atenuado}`}>{t.label}</span>
                              </th>
                            ))}
                            <th
                              scope="col"
                              className={`h-9 min-w-[64px] whitespace-nowrap border-b border-l border-outline-variant/60 px-3 text-center text-[11px] font-semibold ${
                                incluidas ? 'bg-[var(--cal-celeste)] text-primary' : 'bg-[var(--cal-suave)] text-on-surface-variant'
                              }`}
                            >
                              <span className={atenuado}>Prom.</span>
                            </th>
                          </>
                        )}
                      </tr>
                    )}
                  </thead>

                  <tbody>
                    {nomina.map((e, i) => {
                      const filaBase = base[e.id] ?? {}
                      const filaPendiente = grupoPendiente[e.id] ?? {}
                      /* `filaBase` trae explícitamente `null` en los criterios
                         sin registrar —no faltan, valen null—, así que un
                         spread común los volvería a pisar sobre lo que se
                         estaba por guardar. Por eso se combina llave por
                         llave: la nota oficial manda si existe, si no manda
                         el borrador. */
                      const fila: Record<string, number | null> = {}
                      for (const criterioId of new Set([
                        ...Object.keys(filaBase),
                        ...Object.keys(filaPendiente),
                      ])) {
                        fila[criterioId] = filaBase[criterioId] ?? filaPendiente[criterioId] ?? null
                      }
                      const oficial = oficialPorAlumno.get(e.id)
                      const notasTareas = oficial?.notasTareas ?? {}
                      /* El de respaldo, mientras el servidor no tiene el
                         oficial, sigue su misma regla: las tareas cuentan
                         como un criterio más, y solo si están incluidas. */
                      const final =
                        oficial?.promedioOficial ??
                        (incluidas
                          ? promedioCurso({ ...fila, ...notasTareas }, [...competencias, bloqueTareas])
                          : promedioCurso(fila, competencias))
                      const logroFinal = oficial?.logroOficial ?? (final !== null ? logroDe(final) : null)
                      return (
                        <tr
                          key={e.id}
                          className="group transition-colors hover:bg-surface-container-low"
                        >
                          {/* Índice, retrato y nombre: la columna queda fija al desplazar */}
                          <td className="sticky left-0 z-10 h-[52px] border-b border-r border-outline-variant/60 bg-surface px-4 transition-colors group-hover:bg-surface-container-low">
                            <span className="flex min-w-0 items-center gap-3">
                              <span className="w-5 shrink-0 text-right text-[11px] font-medium tabular-nums text-on-surface-variant">
                                {i + 1}
                              </span>
                              <Retrato estudiante={e} />
                              <span className="flex min-w-0 flex-col">
                                <span className="truncate text-xs font-semibold leading-4 text-on-surface">
                                  {nombreCompleto(e)}
                                </span>
                                <span className="truncate text-[11px] font-normal leading-4 text-on-surface-variant">
                                  {e.codigo}
                                </span>
                              </span>
                            </span>
                          </td>

                          {competencias.map((k, idx) => {
                            const prom = promedioCompetencia(fila, k)
                            return (
                              <Fragment key={k.id}>
                                {k.criterios.map((c, j) => (
                                  <td
                                    key={c.id}
                                    className={`border-b border-outline-variant/60 px-1.5 text-center ${
                                      j === 0 && idx > 0 ? 'border-l' : ''
                                    }`}
                                  >
                                    <CeldaNota
                                      valor={fila[c.id] ?? null}
                                      bloqueada={filaBase[c.id] != null}
                                      etiqueta={`${c.label} de ${nombreCompleto(e)}`}
                                      onCambio={texto => escribirBorrador(e.id, c.id, texto)}
                                    />
                                  </td>
                                ))}

                                {k.criterios.length === 0 && (
                                  <td
                                    className={`border-b border-outline-variant/60 px-1.5 text-center text-xs text-on-surface-variant ${
                                      idx > 0 ? 'border-l' : ''
                                    }`}
                                  >
                                    —
                                  </td>
                                )}

                                <td
                                  className={`border-b border-l border-outline-variant/60 bg-[var(--cal-celeste)] px-3 text-center text-xs font-semibold tabular-nums ${tono(prom)}`}
                                >
                                  {etiquetaNota(prom)}
                                </td>
                              </Fragment>
                            )
                          })}

                          {hayTareas && (
                            <>
                              {bloqueTareas.criterios.map((t, j) => (
                                <td
                                  key={t.id}
                                  title="Se califica desde la tarea"
                                  className={`border-b border-outline-variant/60 px-1.5 text-center text-xs font-medium tabular-nums ${
                                    j === 0 ? 'border-l' : ''
                                  } ${incluidas ? tono(notasTareas[t.id] ?? null) : 'text-on-surface-variant'}`}
                                >
                                  <span className={atenuado}>{etiquetaNota(notasTareas[t.id] ?? null)}</span>
                                </td>
                              ))}
                              <td
                                className={`border-b border-l border-outline-variant/60 px-3 text-center text-xs font-semibold tabular-nums ${
                                  incluidas
                                    ? `bg-[var(--cal-celeste)] ${tono(promedioCompetencia(notasTareas, bloqueTareas))}`
                                    : 'text-on-surface-variant'
                                }`}
                              >
                                <span className={atenuado}>
                                  {etiquetaNota(promedioCompetencia(notasTareas, bloqueTareas))}
                                </span>
                              </td>
                            </>
                          )}

                          <td
                            className={`border-b border-l border-outline-variant/60 px-4 text-center text-[13px] font-bold tabular-nums ${tono(final)}`}
                          >
                            <span className="flex items-center justify-center gap-1.5">
                              {etiquetaNota(final)}
                              {logroFinal && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-4 ${claseLogro(logroFinal)}`}
                                >
                                  {logroFinal}
                                </span>
                              )}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pie: abrir una competencia nueva, qué hay en la tabla y con qué
                  escala se lee */}
              <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 text-[11px] font-medium text-on-surface-variant">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={agregarCompetencia}
                    disabled={estructura.enCurso}
                    className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-[7px] border border-outline-variant bg-surface px-3 text-[11px] font-medium text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={13} strokeWidth={1.75} className="shrink-0" />
                    Añadir competencia
                  </button>
                  <span>
                    {nomina.length} estudiantes · {competencias.length} competencias ·{' '}
                    {totalCriterios} criterios
                    {hayTareas &&
                      ` · ${tareas.actividades.length} ${
                        tareas.actividades.length === 1 ? 'tarea calificada' : 'tareas calificadas'
                      }${incluidas ? ', en el promedio' : ', fuera del promedio'}`}
                  </span>
                  {estructura.error && (
                    <span className="font-medium text-error">{mensajeAmable(estructura.error)}</span>
                  )}
                  {tareasEnPromedio.error && (
                    <span className="font-medium text-error">{mensajeAmable(tareasEnPromedio.error)}</span>
                  )}
                </div>
              </div>
            </div>
            )}
            </div>
          </div>
        </main>
      </div>

      <MobileNav />

      <ConfirmacionOtpModal
        abierto={confirmacionNotasAbierta}
        alCerrar={() => setConfirmacionNotasAbierta(false)}
        alConfirmar={guardarConfirmado}
      />

      {baja && (
        <Confirmacion
          baja={baja}
          eliminando={estructura.enCurso}
          onCancelar={() => setBaja(null)}
          onConfirmar={confirmarBaja}
        />
      )}
    </div>
  )
}

/**
 * Título, texto gris y leyenda, como el encabezado de «Tu Horario». La
 * leyenda dice qué significan los tonos de la tabla.
 */
function Encabezado({ conTareas = false }: { conTareas?: boolean }) {
  return (
    <div className="calificaciones-encabezado">
      <h1>Calificaciones</h1>
      <p>
        Las notas de cada estudiante, por competencia y criterio. Elegí el curso y la sección para
        ver la tabla; los promedios se calculan solos a medida que registrás las notas.
      </p>
      <div className="calificaciones-leyenda" aria-label="Qué significan los colores de la tabla">
        <span><i className="calificaciones-punto-promedio" aria-hidden />Promedio de competencia</span>
        <span><i className="calificaciones-punto-bajo" aria-hidden />Debajo de {NOTA_APROBATORIA}</span>
        {conTareas && <span><i className="calificaciones-punto-tareas" aria-hidden />Tareas calificadas</span>}
      </div>
    </div>
  )
}

/**
 * Si las tareas calificadas cuentan para el promedio del curso. Apagado, el
 * bloque de tareas va atenuado; encendido, pesa como una competencia más.
 */
function InterruptorPromedio({
  activo,
  ocupado,
  deshabilitado,
  onCambio,
}: {
  activo: boolean
  ocupado: boolean
  deshabilitado: boolean
  onCambio: (activo: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label="Las tareas calificadas cuentan para el promedio del curso"
      title={
        deshabilitado
          ? 'Este bimestre está cerrado: su promedio ya no cambia'
          : activo
            ? 'Las tareas cuentan para el promedio del curso. Pulsá para sacarlas.'
            : 'Las tareas no cuentan para el promedio. Pulsá para sumarlas.'
      }
      disabled={deshabilitado || ocupado}
      onClick={() => onCambio(!activo)}
      className="flex shrink-0 items-center gap-1.5 rounded-full text-[10px] font-medium text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
          activo ? 'bg-primary' : 'bg-surface-container-highest'
        }`}
      >
        <span
          className={`h-3 w-3 rounded-full bg-surface shadow-xs transition-transform ${
            activo ? 'translate-x-3' : 'translate-x-0'
          }`}
        />
      </span>
      {ocupado ? 'Guardando…' : activo ? 'En el promedio' : 'Fuera del promedio'}
    </button>
  )
}

/** Color del promedio: en rojo cuando queda por debajo del aprobatorio. */
function tono(nota: number | null) {
  if (nota === null) return 'text-on-surface-variant'
  return nota < NOTA_APROBATORIA ? 'text-error' : 'text-on-surface'
}

/* ── Controles de columna ────────────────────────────────────────── */

/**
 * Cluster de botones de una cabecera. Ocupa su sitio siempre —solo cambia de
 * opacidad— para que asomar el mouse no mueva el título de la columna.
 */
function Controles({
  grupo = 'group-hover/col:opacity-100',
  children,
}: {
  /** Qué grupo lo revela; por defecto el de la competencia. */
  grupo?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={`flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 ${grupo}`}
    >
      {children}
    </span>
  )
}

/** Botón de icono de una cabecera: área de pulsación propia y sin borde. */
function BotonMini({
  icono: Icono,
  etiqueta,
  onClick,
  peligro = false,
}: {
  icono: LucideIcon
  etiqueta: string
  onClick: () => void
  peligro?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={etiqueta}
      aria-label={etiqueta}
      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] text-on-surface-variant outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
        peligro
          ? 'hover:bg-error-container hover:text-error'
          : 'hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      <Icono size={12} strokeWidth={1.75} />
    </button>
  )
}

/** Máximo de caracteres de un criterio en la tabla; el resto no se ve. */
const MAX_ETIQUETA = 20
/** Una competencia general admite más texto que uno de sus criterios. */
const MAX_ETIQUETA_COMPETENCIA = 50

/** Recorta con puntos suspensivos; el texto completo sigue en el `title`. */
function truncar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max)}…` : texto
}

/**
 * Título de una columna. En reposo es un botón —al pasar el mouse se subraya
 * de puntos, que es lo que avisa de que se puede reescribir— y en edición
 * cede el sitio al campo de texto con el nombre completo, sin recortar.
 */
function Etiqueta({
  valor,
  editando,
  onAbrir,
  onCerrar,
  onGuardar,
  anchoInput,
  max = MAX_ETIQUETA,
}: {
  valor: string
  editando: boolean
  onAbrir: () => void
  onCerrar: () => void
  onGuardar: (label: string) => void
  anchoInput: string
  /** Tope de caracteres al mostrarla; el criterio usa el general por defecto. */
  max?: number
}) {
  if (editando) {
    return (
      <CampoEtiqueta inicial={valor} ancho={anchoInput} onGuardar={onGuardar} onCerrar={onCerrar} />
    )
  }
  return (
    <button
      type="button"
      onClick={onAbrir}
      title={valor}
      className="min-w-0 truncate rounded-[5px] px-0.5 underline-offset-4 outline-none transition-colors hover:underline hover:decoration-dashed focus-visible:ring-2 focus-visible:ring-primary"
    >
      {truncar(valor, max)}
    </button>
  )
}

/**
 * Campo de un título. Se monta recién al entrar en edición, así arranca
 * siempre con el texto vigente. Enter y salir del campo guardan; Escape
 * descarta —y la marca evita que el `blur` de desmontar vuelva a guardar—.
 */
function CampoEtiqueta({
  inicial,
  ancho,
  onGuardar,
  onCerrar,
}: {
  inicial: string
  ancho: string
  onGuardar: (label: string) => void
  onCerrar: () => void
}) {
  const [texto, setTexto] = useState(inicial)
  const cancelado = useRef(false)

  const guardar = () => {
    if (cancelado.current) return
    const limpio = texto.trim()
    if (limpio) onGuardar(limpio)
    onCerrar()
  }

  return (
    <input
      value={texto}
      autoFocus
      aria-label={`Nombre de la columna ${inicial}`}
      onFocus={e => e.target.select()}
      onChange={e => setTexto(e.target.value)}
      onBlur={guardar}
      onKeyDown={e => {
        if (e.key === 'Enter') guardar()
        if (e.key === 'Escape') {
          cancelado.current = true
          onCerrar()
        }
      }}
      className={`h-[26px] rounded-[6px] border border-primary bg-surface px-1.5 text-center text-[11px] font-semibold text-on-surface outline-none ${ancho}`}
    />
  )
}

/* ── Confirmación de baja ────────────────────────────────────────── */

/**
 * Borrar una columna se lleva las notas que tuviera, así que la acción se
 * confirma antes. Se cierra con Escape, con Cancelar o tocando el velo.
 */
function Confirmacion({
  baja,
  eliminando,
  onCancelar,
  onConfirmar,
}: {
  baja: Baja
  eliminando: boolean
  onCancelar: () => void
  onConfirmar: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancelar()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancelar])

  const esCompetencia = baja.tipo === 'competencia'

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
      <div
        aria-hidden
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onCancelar}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-baja"
        className="sombra-modal relative z-10 flex w-full max-w-[420px] flex-col gap-4 rounded-[14px] border border-outline-variant bg-surface p-6"
      >
        <div className="flex flex-col gap-1.5">
          <h2 id="titulo-baja" className="text-lg font-bold leading-6 text-on-surface">
            {esCompetencia ? '¿Eliminar la competencia?' : '¿Eliminar el criterio?'}
          </h2>
          <p className="text-[13px] font-normal leading-5 text-on-surface-variant">
            Se quita <span className="font-semibold text-on-surface">«{baja.label}»</span> de la
            tabla
            {esCompetencia && baja.criterios > 0 ? ` con sus ${baja.criterios} criterios` : ''}. Las
            notas registradas en {esCompetencia ? 'esas columnas' : 'esa columna'} se pierden.
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            disabled={eliminando}
            className="flex h-9 items-center justify-center rounded-[7px] border border-outline-variant bg-surface px-5 text-sm font-semibold leading-5 text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirmar}
            disabled={eliminando}
            className="flex h-9 items-center justify-center gap-1.5 rounded-[7px] bg-error px-5 text-sm font-semibold leading-5 text-on-error shadow-xs outline-none transition-colors hover:bg-error-dim focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={14} strokeWidth={1.75} className="shrink-0" />
            {eliminando ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Retrato ─────────────────────────────────────────────────────── */

/** Bandas para las iniciales: cuatro acentos de la paleta, uno por persona. */
const DEGRADADOS = [
  'from-[#2D6EF0] to-[#5C8FF5]',
  'from-[#5B54E8] to-[#7C5CFF]',
  'from-[#0E9F6E] to-[#22C58B]',
  'from-[#0E8FA5] to-[#22B8D4]',
]

/**
 * Foto del estudiante o, si no tiene, sus iniciales sobre un degradado.
 *
 * La foto es privada: `useUrlAvatar` la baja con la sesión y la sirve como
 * blob. Mientras llega —o si falla— se ven las iniciales.
 */
function Retrato({ estudiante }: { estudiante: Estudiante }) {
  const foto = useUrlAvatar(estudiante.foto)
  if (foto) {
    return (
      <img
        src={foto}
        alt=""
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 rounded-full object-cover"
      />
    )
  }
  const banda = DEGRADADOS[Number(estudiante.codigo.slice(-2)) % DEGRADADOS.length]
  return (
    <span
      aria-hidden
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white ${banda}`}
    >
      {iniciales(estudiante)}
    </span>
  )
}

/* ── Celda de nota ───────────────────────────────────────────────── */

/**
 * La nota se lee como texto y se edita en el sitio: el campo no tiene marco
 * hasta que se pasa el mouse o entra el foco, así la tabla no se llena de
 * cajas. Vacía queda «sin registrar».
 *
 * Una vez registrada, la celda se bloquea: el docente la sube una sola vez y
 * de ahí en más solo administración puede tocarla.
 */
function CeldaNota({
  valor,
  etiqueta,
  bloqueada,
  onCambio,
}: {
  valor: number | null
  etiqueta: string
  bloqueada: boolean
  onCambio: (texto: string) => void
}) {
  const desaprobado = valor !== null && valor < NOTA_APROBATORIA

  if (bloqueada) {
    return (
      <span
        aria-label={etiqueta}
        title="Ya está registrada: para cambiarla hay que pedírselo a administración"
        className={`inline-flex h-7 w-12 items-center justify-center text-xs font-medium tabular-nums ${
          desaprobado ? 'text-error' : 'text-on-surface'
        }`}
      >
        {valor}
      </span>
    )
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      value={valor ?? ''}
      placeholder="—"
      aria-label={etiqueta}
      onChange={e => onCambio(e.target.value)}
      onFocus={e => e.target.select()}
      className={`h-7 w-12 rounded-md border border-transparent bg-transparent text-center text-xs font-medium tabular-nums outline-none transition-colors placeholder:text-on-surface-variant hover:border-outline-variant focus:border-primary focus:bg-surface ${
        desaprobado ? 'text-error' : 'text-on-surface'
      }`}
    />
  )
}

/* ── Selector ────────────────────────────────────────────────────── */

/**
 * Desplegable de una sola elección, con el mismo marco que el filtro de
 * periodo del inicio. Se cierra con Escape, al elegir o al hacer clic fuera.
 */
function Selector<T extends { id: string }>({
  rotulo,
  opciones,
  valor,
  onCambio,
  etiqueta,
  item,
  ancho,
}: {
  rotulo: string
  opciones: readonly T[]
  valor: T
  onCambio: (v: T) => void
  /** Texto de la opción en el disparador. */
  etiqueta: (v: T) => string
  /** Cómo se pinta cada opción dentro del menú. */
  item: (v: T) => React.ReactNode
  /** Ancho mínimo del disparador. */
  ancho: string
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

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAbierto(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={`flex h-8 items-center justify-between gap-3 rounded-[8px] border border-[var(--cal-borde)] bg-surface px-3 outline-none transition-colors hover:bg-[var(--cal-suave)] focus-visible:ring-2 focus-visible:ring-primary ${ancho}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 text-[12px] font-normal leading-5 text-on-surface-variant">
            {rotulo}:
          </span>
          <span className="truncate text-[12px] font-medium leading-5 text-on-surface">
            {etiqueta(valor)}
          </span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={1.33}
          className={`shrink-0 text-on-surface opacity-50 transition-transform duration-200 ${
            abierto ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        role="listbox"
        aria-label={rotulo}
        className={`absolute left-0 top-full z-50 mt-2 w-max min-w-full max-w-[340px] origin-top-left overflow-hidden rounded-[14px] border border-outline-variant bg-surface p-2 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-150 ease-out ${
          abierto ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        {opciones.map(o => {
          const activa = o.id === valor.id
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={activa}
              onClick={() => {
                onCambio(o)
                setAbierto(false)
              }}
              className="flex w-full items-center justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container"
            >
              {item(o)}
              {activa && <Check size={14} strokeWidth={2} className="shrink-0 text-primary" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
