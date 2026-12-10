import { useMemo, useState } from 'react'
import {
  BookOpen,
  CalendarRange,
  GraduationCap,
  Plus,
  RotateCcw,
  Sun,
  UserPlus,
  UserStar,
  X,
} from 'lucide-react'
import { EstadoCarga, mensajeAmable } from '@kooaly/api'
import { tonoNivel, type Turno } from '../../data/aulas'
import {
  useAlumnosSinAula,
  useAniosLectivos,
  useAsignacionesDeAula,
  useCursosPanel,
  useDocentes,
  useNiveles,
  type AulaPanel as Aula,
} from '../../datos'
import SelectMenu from '../ui/SelectMenu'
import { degradados, iniciales } from '../ui/explorador-utils'
import { Campo, Seccion, control } from '../academico/ficha'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Configuración del aula: misma ficha que la de una actividad,
   con los ajustes generales del aula —identidad, tutoría,
   cursos y matrícula—.

   El nombre del aula es su grado y su sección («5.º de
   secundaria B»), y el nivel sale del grado: por eso se editan
   eligiendo nivel, grado y sección. El ciclo es el año lectivo.
   Mover un aula de grado o de año tiene condiciones —las explica
   cada campo— y el servidor las vuelve a comprobar.

   Los cursos y las matrículas se guardan en el acto: no son
   campos del aula sino cosas que cuelgan de ella, y cada una se
   ve enseguida en los portales de sus alumnos y en Cursos.
   ──────────────────────────────────────────────────────────── */

const turnos: Turno[] = ['Mañana', 'Tarde']
/** Tope de cupo que admite un aula del colegio. */
const CUPO_MAXIMO = 40

/** Lo que viaja al servidor al guardar la ficha, ya en su forma. */
export interface AjustesGuardados {
  turno?: 'mañana' | 'tarde'
  cupo?: number
  /** El perfil del docente, que es con lo que se pone un tutor. */
  tutorDocenteId?: string
  gradoId?: string
  letra?: string
  anioLectivoId?: string
  matriculaAbierta?: boolean
}

export default function AjustesAula({
  aula,
  onGuardar,
  onAsignarCurso,
  onRetirarCurso,
  onMatricular,
}: {
  aula: Aula
  onGuardar: (cambios: AjustesGuardados) => Promise<unknown>
  /** Pone un curso a cargo de un docente en esta aula. */
  onAsignarCurso: (datos: { cursoId: string; docenteId: string }) => Promise<unknown>
  onRetirarCurso: (asignacionId: string) => Promise<unknown>
  onMatricular: (alumnoId: string) => Promise<unknown>
}) {
  const { niveles } = useNiveles()
  const { anios } = useAniosLectivos()
  const { docentes } = useDocentes()
  const { cursos: catalogo, cargando, error, recargar } = useCursosPanel()
  const { asignaciones } = useAsignacionesDeAula(aula.id)
  const { alumnos: sinAula } = useAlumnosSinAula()

  /* ── Borrador de la ficha ── */
  const [turno, setTurno] = useState<Turno>(aula.turno)
  const [cupo, setCupo] = useState(aula.cupo)
  const [tutorId, setTutorId] = useState('')
  const [gradoId, setGradoId] = useState(aula.gradoId)
  const [letra, setLetra] = useState(aula.letra)
  const [anioId, setAnioId] = useState(aula.anioLectivoId)
  const [abierta, setAbierta] = useState(aula.matriculaAbierta)

  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  /* ── Altas en el acto ── */
  const [cursoNuevo, setCursoNuevo] = useState('')
  const [docenteNuevo, setDocenteNuevo] = useState('')
  const [alumnoNuevo, setAlumnoNuevo] = useState('')
  const [ocupado, setOcupado] = useState<'curso' | 'alumno' | string | null>(null)

  /** El nivel del grado elegido; cambiar de nivel es elegir un grado de otro. */
  const nivelDe = (id: string) => niveles.find(n => n.grados.some(g => g.id === id))
  const nivelElegido = nivelDe(gradoId)
  const gradoElegido = nivelElegido?.grados.find(g => g.id === gradoId)
  const nombreNuevo = `${gradoElegido?.nombre ?? ''} ${letra.trim().toUpperCase()}`.trim()

  const matriculados = aula.alumnos
  const lleno = matriculados >= aula.cupo
  const conCursos = asignaciones.length > 0
  const conAlgo = conCursos || matriculados > 0

  const cambios: AjustesGuardados = {
    ...(turno !== aula.turno ? { turno: turno === 'Mañana' ? 'mañana' : 'tarde' } : {}),
    ...(cupo !== aula.cupo ? { cupo: Math.min(CUPO_MAXIMO, Math.max(matriculados, cupo)) } : {}),
    ...(tutorId ? { tutorDocenteId: tutorId } : {}),
    ...(gradoId !== aula.gradoId ? { gradoId } : {}),
    ...(letra.trim().toUpperCase() !== aula.letra ? { letra: letra.trim().toUpperCase() } : {}),
    ...(anioId !== aula.anioLectivoId ? { anioLectivoId: anioId } : {}),
    ...(abierta !== aula.matriculaAbierta ? { matriculaAbierta: abierta } : {}),
  }
  const cambiado = Object.keys(cambios).length > 0
  const letraValida = /^[A-Za-zÑñ0-9]{1,2}$/.test(letra.trim())

  const tutorElegido = docentes.find(d => d.perfilId === tutorId)

  /**
   * Cursos del grado del aula que todavía no tiene asignados. Salen del plan
   * de estudios, por id: un curso recién creado en Cursos aparece acá solo.
   */
  const disponibles = useMemo(() => {
    const asignados = new Set(asignaciones.map(a => a.cursoId))
    return catalogo.filter(c => c.gradoId === aula.gradoId && !asignados.has(c.id))
  }, [catalogo, asignaciones, aula.gradoId])

  const descartar = () => {
    setTurno(aula.turno)
    setCupo(aula.cupo)
    setTutorId('')
    setGradoId(aula.gradoId)
    setLetra(aula.letra)
    setAnioId(aula.anioLectivoId)
    setAbierta(aula.matriculaAbierta)
    setAviso(null)
  }

  /** Corre una escritura y dice cómo salió; el servidor tiene la última palabra. */
  const ejecutar = async (que: string, accion: () => Promise<unknown>, ok: string) => {
    setOcupado(que)
    setAviso(null)
    try {
      await accion()
      setAviso({ tipo: 'ok', texto: ok })
      return true
    } catch (problema) {
      setAviso({ tipo: 'error', texto: mensajeAmable(problema) })
      return false
    } finally {
      setOcupado(null)
    }
  }

  const guardar = async () => {
    if (!letraValida) {
      setAviso({ tipo: 'error', texto: 'La sección es una o dos letras o números: «A», «B2».' })
      return
    }
    setGuardando(true)
    const hecho = await ejecutar('ficha', () => onGuardar(cambios), 'Cambios guardados')
    setGuardando(false)
    if (hecho) setTutorId('')
  }

  const asignar = async () => {
    if (!cursoNuevo || !docenteNuevo) return
    const hecho = await ejecutar(
      'curso',
      () => onAsignarCurso({ cursoId: cursoNuevo, docenteId: docenteNuevo }),
      'Curso asignado: sus alumnos ya lo ven en su portal'
    )
    if (hecho) {
      setCursoNuevo('')
      setDocenteNuevo('')
    }
  }

  const matricular = async () => {
    if (!alumnoNuevo) return
    const hecho = await ejecutar('alumno', () => onMatricular(alumnoNuevo), 'Alumno matriculado')
    if (hecho) setAlumnoNuevo('')
  }

  /** Por qué no se puede matricular ahora, o nada si se puede. */
  const bloqueoMatricula = !aula.matriculaAbierta
    ? 'La matrícula del aula está cerrada.'
    : lleno
      ? `El aula llegó a su cupo (${aula.cupo}). Subí el cupo para matricular a alguien más.`
      : null

  return (
    <>
      {/* Encabezado: resumen de la sección y acciones de la ficha */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Configuración</h2>
          <span className="text-[11px] font-medium text-on-surface-variant">
            Ajustes generales del aula
          </span>
          {cambiado && (
            <span className="flex h-[22px] items-center rounded-full bg-warning-container px-2.5 text-[10px] font-semibold text-warning">
              Sin guardar
            </span>
          )}
          {aviso && (
            <span
              role="status"
              className={`text-[11px] font-medium ${
                aviso.tipo === 'ok' ? 'text-tertiary' : 'text-error'
              }`}
            >
              {aviso.texto}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={descartar}
            disabled={!cambiado || guardando}
            className={BOTON_SECUNDARIO}
          >
            <RotateCcw size={13} strokeWidth={1.75} />
            Descartar
          </button>

          <button
            type="button"
            onClick={() => void guardar()}
            disabled={!cambiado || guardando}
            className={BOTON_PRIMARIO}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>

      <EstadoCarga cargando={false} error={error} recargar={recargar} que="el plan de estudios" />

      {/* Cuerpo: identidad, tutoría y cursos, y matrícula */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-outline-variant">
        <div className="grid gap-5 p-[18px] lg:grid-cols-[260px_minmax(0,1fr)_260px] lg:gap-0">
          {/* ── Identidad ── */}
          <div className="lg:pr-5">
            <Seccion titulo="Identidad">
              <div className="space-y-2">
                {/* El nombre es el grado con su sección: se editan los dos y
                    se ve cómo queda. */}
                <Campo rotulo="Nombre del aula">
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <SelectMenu
                        compacto
                        icono={GraduationCap}
                        etiqueta="Grado"
                        valor={gradoId}
                        deshabilitado={conCursos}
                        onCambio={setGradoId}
                        opciones={(nivelElegido?.grados ?? []).map(g => ({
                          valor: g.id,
                          etiqueta: g.nombre,
                        }))}
                      />
                    </div>
                    <div className="w-[56px] shrink-0">
                      <input
                        value={letra}
                        maxLength={2}
                        onChange={e => setLetra(e.target.value.toUpperCase())}
                        aria-label="Sección"
                        placeholder="A"
                        className={`${control} text-center uppercase ${
                          letraValida ? '' : 'border-error'
                        }`}
                      />
                    </div>
                  </div>
                </Campo>
                <p className="pl-1 text-[10px] font-medium text-on-surface-variant">
                  Queda como <span className="font-semibold text-on-surface">{nombreNuevo}</span>
                </p>

                <Campo rotulo="Ciclo">
                  <SelectMenu
                    compacto
                    icono={CalendarRange}
                    etiqueta="Ciclo"
                    valor={anioId}
                    deshabilitado={conAlgo}
                    onCambio={setAnioId}
                    opciones={anios
                      .filter(a => a.estado !== 'cerrado' || a.id === aula.anioLectivoId)
                      .map(a => ({
                        valor: a.id,
                        etiqueta: `${a.anio}${a.estado === 'activo' ? ' · en curso' : a.estado === 'planificado' ? ' · planificado' : ''}`,
                      }))}
                  />
                </Campo>
                {conAlgo && (
                  <p className="pl-1 text-[10px] font-medium leading-[14px] text-on-surface-variant">
                    Tiene matrículas o cursos de este año: solo un aula vacía cambia de ciclo.
                  </p>
                )}
              </div>
            </Seccion>

            <Seccion titulo="Nivel y turno">
              <div className="space-y-2">
                <Campo rotulo="Nivel">
                  <SelectMenu
                    compacto
                    icono={BookOpen}
                    etiqueta="Nivel"
                    valor={nivelElegido?.id ?? ''}
                    deshabilitado={conCursos}
                    onCambio={id => {
                      /* Otro nivel es otro grado: se toma el primero de ese
                         nivel, y el grado se ajusta al lado si hace falta. */
                      const primero = niveles.find(n => n.id === id)?.grados[0]
                      if (primero) setGradoId(primero.id)
                    }}
                    opciones={niveles.map(n => ({ valor: n.id, etiqueta: n.nombre }))}
                  />
                </Campo>
                {conCursos && (
                  <p className="pl-1 text-[10px] font-medium leading-[14px] text-on-surface-variant">
                    Tiene {asignaciones.length} curso{asignaciones.length === 1 ? '' : 's'} de su
                    grado: retiralos para cambiarla de grado o de nivel.
                  </p>
                )}

                <SelectMenu
                  compacto
                  icono={Sun}
                  etiqueta="Turno del aula"
                  valor={turno}
                  onCambio={valor => setTurno(valor as Turno)}
                  opciones={turnos.map(t => ({ valor: t, etiqueta: t }))}
                />
              </div>

              <span
                className={`mt-2 flex h-[24px] w-fit items-center rounded-full px-2.5 text-[10px] font-semibold ${
                  tonoNivel[(nivelElegido?.nombre as Aula['nivel']) ?? aula.nivel] ??
                  tonoNivel[aula.nivel]
                }`}
              >
                {nivelElegido?.nombre ?? aula.nivel} · {turno}
              </span>
            </Seccion>

            <Seccion titulo="Tutoría" ultima>
              <SelectMenu
                compacto
                icono={UserStar}
                etiqueta="Docente a cargo del aula"
                valor={tutorId}
                onCambio={setTutorId}
                opciones={docentes.map(d => ({ valor: d.perfilId, etiqueta: d.nombre }))}
              />

              <span className="mt-2 flex h-[30px] w-fit max-w-full items-center gap-2 rounded-full border border-outline-variant px-2 pr-3">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[8px] font-bold text-white ${
                    degradados[aula.tutor.length % degradados.length]
                  }`}
                >
                  {iniciales(tutorElegido?.nombre ?? aula.tutor)}
                </span>
                <span className="min-w-0 truncate text-[11px] font-medium text-on-surface">
                  Tutor: {tutorElegido?.nombre ?? aula.tutor}
                </span>
              </span>
            </Seccion>
          </div>

          {/* ── Cursos asignados ── */}
          <div className="lg:border-l lg:border-outline-variant lg:px-5">
            <Seccion titulo="Cursos Asignados">
              {/* Poner o quitar un curso se guarda en el acto: es una
                  asignación, no un campo del aula. Sus alumnos lo ganan o lo
                  pierden en su portal al instante, y Cursos se entera igual. */}
              {cargando && catalogo.length === 0 ? null : asignaciones.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {asignaciones.map(asignacion => (
                    <li
                      key={asignacion.id}
                      className="flex h-[38px] items-center gap-2 rounded-[10px] border border-outline-variant bg-surface pl-3 pr-1.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-medium text-on-surface">
                          {asignacion.curso}
                        </span>
                        <span className="block truncate text-[10px] font-medium text-on-surface-variant">
                          {asignacion.docente}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={ocupado === asignacion.id}
                        onClick={() =>
                          void ejecutar(
                            asignacion.id,
                            () => onRetirarCurso(asignacion.id),
                            `${asignacion.curso} retirado del aula`
                          )
                        }
                        aria-label={`Quitar ${asignacion.curso}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant transition-colors hover:bg-error-container hover:text-error disabled:opacity-40"
                      >
                        <X size={13} strokeWidth={1.75} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] font-medium text-on-surface-variant">
                  El aula todavía no tiene cursos asignados.
                </p>
              )}

              {disponibles.length > 0 ? (
                <div className="mt-2.5 space-y-2">
                  <SelectMenu
                    compacto
                    icono={Plus}
                    etiqueta="Curso del plan de estudios"
                    valor={cursoNuevo}
                    onCambio={setCursoNuevo}
                    opciones={disponibles.map(c => ({ valor: c.id, etiqueta: c.nombre }))}
                  />

                  <SelectMenu
                    compacto
                    icono={UserStar}
                    etiqueta="Docente que lo dicta"
                    valor={docenteNuevo}
                    onCambio={setDocenteNuevo}
                    opciones={docentes.map(d => ({ valor: d.perfilId, etiqueta: d.nombre }))}
                  />

                  <button
                    type="button"
                    onClick={() => void asignar()}
                    disabled={!cursoNuevo || !docenteNuevo || ocupado === 'curso'}
                    className={BOTON_SECUNDARIO}
                  >
                    <Plus size={13} strokeWidth={2} />
                    {ocupado === 'curso' ? 'Asignando…' : 'Asignar al aula'}
                  </button>
                </div>
              ) : (
                <p className="mt-2.5 text-[10px] font-medium text-on-surface-variant">
                  El aula ya tiene asignado todo el plan de su grado.
                </p>
              )}
            </Seccion>
          </div>

          {/* ── Matrícula ── */}
          <div className="lg:border-l lg:border-outline-variant lg:pl-5">
            <Seccion titulo="Estado de la matrícula">
              {/* Abierta o cerrada a mano: cerrada no recibe a nadie aunque
                  le sobren lugares. Se guarda con el resto de la ficha. */}
              <div
                role="radiogroup"
                aria-label="Estado de la matrícula"
                className="grid grid-cols-2 gap-1 rounded-full border border-outline-variant bg-surface-container p-[3px]"
              >
                {[
                  { valor: true, rotulo: 'Abierta' },
                  { valor: false, rotulo: 'Cerrada' },
                ].map(o => (
                  <button
                    key={o.rotulo}
                    type="button"
                    role="radio"
                    aria-checked={abierta === o.valor}
                    onClick={() => setAbierta(o.valor)}
                    className={`h-[26px] rounded-full text-[11px] font-semibold transition-colors ${
                      abierta === o.valor
                        ? o.valor
                          ? 'bg-success-container text-on-success-container shadow-xs'
                          : 'bg-error-container text-on-error-container shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {o.rotulo}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[10px] font-medium leading-[15px] text-on-surface-variant">
                {abierta
                  ? lleno
                    ? 'Abierta, pero sin lugares: llegó a su cupo.'
                    : `Recibe alumnos hasta completar el cupo (${aula.cupo - matriculados} libres).`
                  : 'No recibe matrículas nuevas, sobren lugares o no.'}
              </p>
            </Seccion>

            <Seccion titulo="Cupo">
              <Campo rotulo="Cupo del aula">
                <input
                  type="number"
                  value={cupo}
                  min={matriculados}
                  max={CUPO_MAXIMO}
                  onChange={e => setCupo(Number(e.target.value))}
                  className={control}
                />
              </Campo>

              <p className="mt-1.5 pl-1 text-[10px] font-medium text-on-surface-variant">
                {matriculados} matriculados · mínimo {matriculados}, máximo {CUPO_MAXIMO}
              </p>

              {cupo < matriculados && (
                <p className="mt-1.5 pl-1 text-[10px] font-medium text-error">
                  Hay más alumnos matriculados que el cupo indicado.
                </p>
              )}
            </Seccion>

            <Seccion titulo="Matricular alumno" ultima>
              {/* La misma regla que el servidor: con el aula llena o cerrada
                  no se ofrece; y si dos lo intentan a la vez, el servidor
                  deja entrar solo a los que caben. */}
              {bloqueoMatricula ? (
                <p className="rounded-[10px] bg-surface-container-low px-3 py-2 text-[10px] font-medium leading-[15px] text-on-surface-variant">
                  {bloqueoMatricula}
                </p>
              ) : sinAula.length === 0 ? (
                <p className="text-[10px] font-medium text-on-surface-variant">
                  No hay alumnos sin aula para matricular.
                </p>
              ) : (
                <div className="space-y-2">
                  <SelectMenu
                    compacto
                    icono={UserPlus}
                    etiqueta="Alumno sin aula"
                    valor={alumnoNuevo}
                    onCambio={setAlumnoNuevo}
                    opciones={sinAula.map(a => ({ valor: a.perfilId, etiqueta: a.nombre }))}
                  />
                  <button
                    type="button"
                    onClick={() => void matricular()}
                    disabled={!alumnoNuevo || ocupado === 'alumno'}
                    className={BOTON_SECUNDARIO}
                  >
                    <UserPlus size={13} strokeWidth={2} />
                    {ocupado === 'alumno' ? 'Matriculando…' : 'Matricular'}
                  </button>
                </div>
              )}
            </Seccion>
          </div>
        </div>
      </div>
    </>
  )
}
