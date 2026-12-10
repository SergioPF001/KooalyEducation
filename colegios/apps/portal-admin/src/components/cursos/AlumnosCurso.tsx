import { useState } from 'react'
import { ClipboardList, Notebook } from 'lucide-react'
import { EstadoCarga } from '@kooaly/api'
import AvatarPersona from '../ui/AvatarPersona'
import type { AlumnoAdmin, CursoPanel } from '../../datos'
import {
  useAsignacionesDeCurso,
  useDetalleNotasAlumno,
  useNotasPorActividad,
} from '../../datos'
import { etiquetaFecha } from '../../data/actividades'
import { etiquetaNota, logroDe, promedio } from '../../data/notas'

/* ────────────────────────────────────────────────────────────
   Alumnos del curso: la nómina a la izquierda y, al elegir a
   uno, su rendimiento al costado —lo que le puso el docente en
   cada actividad y sus notas por competencia—.
   ──────────────────────────────────────────────────────────── */

export default function AlumnosCurso({
  curso,
  alumnos,
  busqueda,
}: {
  curso: CursoPanel
  alumnos: AlumnoAdmin[]
  busqueda: string
}) {
  const [alumnoId, setAlumnoId] = useState<string | null>(null)

  const texto = busqueda.trim().toLowerCase()
  const filtrados = alumnos
    .filter(a => texto === '' || `${a.nombre} ${a.apoderado}`.toLowerCase().includes(texto))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  /* Lo elegido se resuelve contra la lista a la vista: si la búsqueda deja
     fuera al alumno, el panel pasa al primero que quedó. */
  const enLista = filtrados.find(a => a.id === alumnoId) ?? null
  const elegido = enLista ?? filtrados[0] ?? null

  /* De qué sección se habla: la del aula del alumno elegido, que es donde se
     dicta este curso para él. */
  const { secciones } = useAsignacionesDeCurso(curso.id)
  const seccion = secciones.find(s => s.aula === elegido?.aula) ?? secciones[0] ?? null

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[18px] pt-[18px] lg:flex-row">
      {/* Nómina */}
      <aside className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-[14px] border border-outline-variant lg:w-[268px]">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
          <h2 className="text-[13px] font-semibold text-on-surface">Alumnos</h2>
          <span className="text-[11px] font-medium tabular-nums text-on-surface-variant">
            {filtrados.length}
          </span>
        </header>

        <ul className="min-h-0 flex-1 overflow-y-auto">
          {filtrados.map(alumno => {
            const activo = alumno.id === elegido?.id
            return (
              <li key={alumno.id}>
                <button
                  type="button"
                  onClick={() => setAlumnoId(alumno.id)}
                  aria-pressed={activo}
                  className={`flex w-full items-center gap-2.5 border-b border-outline-variant/60 px-4 py-2.5 text-left transition-colors ${
                    activo ? 'bg-surface-container' : 'hover:bg-surface-container-low'
                  }`}
                >
                  <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={32} />

                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-on-surface">
                      {alumno.nombre}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-on-surface-variant">
                      {alumno.codigo}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}

          {filtrados.length === 0 && (
            <li className="px-4 py-6 text-center text-[11px] font-medium text-on-surface-variant">
              Ningún alumno coincide con la búsqueda.
            </li>
          )}
        </ul>
      </aside>

      {/* Rendimiento del alumno elegido */}
      {elegido ? (
        <FichaRendimiento
          key={elegido.id}
          alumno={elegido}
          curso={curso}
          asignacionId={seccion?.id}
        />
      ) : (
        <p className="flex min-h-0 flex-1 items-center justify-center rounded-[14px] border border-outline-variant px-6 text-center text-xs font-medium text-on-surface-variant">
          Elegí un alumno de la nómina para ver sus notas en el curso.
        </p>
      )}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Panel del alumno
   ──────────────────────────────────────────────────────────── */

function FichaRendimiento({
  alumno,
  curso,
  asignacionId,
}: {
  alumno: AlumnoAdmin
  curso: CursoPanel
  /** La sección donde este alumno cursa la materia. */
  asignacionId: string | undefined
}) {
  const porActividad = useNotasPorActividad(alumno.alumnoId, asignacionId)
  const detalle = useDetalleNotasAlumno(alumno.alumnoId)

  /* El desglose trae todos sus cursos; acá interesa este. */
  const suyo = detalle.cursos.find(c => c.cursoNombre === curso.nombre)

  const bloques = (suyo?.competencias ?? []).map(comp => {
    const notas = comp.criterios.map(criterio => ({
      criterio: { id: criterio.id, label: criterio.descripcion },
      nota: criterio.nota,
    }))
    return { comp: { id: comp.id, label: comp.descripcion }, notas, prom: promedio(notas.map(n => n.nota)) }
  })

  const actividades = porActividad.actividades
  const promActividades = promedio(actividades.map(a => a.nota))
  const promCurso = promedio([promActividades, ...bloques.map(b => b.prom)])
  const logro = logroDe(promCurso)

  const calificadas = actividades.filter(a => a.nota !== null).length

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-outline-variant">
      {/* Quién es y cómo le va en el curso */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-[18px] py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={36} />

          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-on-surface">{alumno.nombre}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
              {curso.nombre} · {curso.grado} · {alumno.codigo}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {logro && (
            <span
              className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[11px] font-semibold ${logro.clase}`}
            >
              {logro.sigla} · {logro.label}
            </span>
          )}
          <span className="rounded-full border border-outline-variant px-2.5 py-1 text-[11px] font-medium text-on-surface-variant">
            Promedio
            <span className="ml-1.5 font-semibold tabular-nums text-on-surface">
              {etiquetaNota(promCurso)}
            </span>
          </span>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-[18px] overflow-y-auto p-[18px]">
        <EstadoCarga
          cargando={porActividad.cargando || detalle.cargando}
          error={porActividad.error ?? detalle.error}
          recargar={porActividad.recargar}
          que="las notas del alumno"
        />

        {/* Actividades del docente: las calificadas con su nota y el resto con
            el estado en el que están */}
        <section>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
              <ClipboardList size={14} strokeWidth={1.75} className="shrink-0" />
              Actividades del curso
            </h3>
            <span className="text-[11px] font-medium tabular-nums text-on-surface-variant">
              {calificadas} de {actividades.length} calificadas · promedio{' '}
              <span className="font-semibold text-on-surface">{etiquetaNota(promActividades)}</span>
            </span>
          </div>

          <ul className="overflow-hidden rounded-[12px] border border-outline-variant">
            {actividades.length === 0 && (
              <li className="px-3.5 py-6 text-center text-[11px] font-medium text-on-surface-variant">
                El docente todavía no publicó actividades.
              </li>
            )}

            {actividades.map(actividad => (
              <li
                key={actividad.id}
                className="flex items-center gap-3 border-b border-outline-variant/60 px-3.5 py-2.5 last:border-b-0"
              >
                <span
                  aria-hidden
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    actividad.nota !== null
                      ? 'bg-tertiary'
                      : actividad.entregada
                        ? 'bg-warning'
                        : 'bg-outline-variant'
                  }`}
                />

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-on-surface">
                    {actividad.titulo}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-on-surface-variant">
                    {actividad.tipo} · cierra {etiquetaFecha(actividad.cierra)} ·{' '}
                    {actividad.nota !== null
                      ? 'calificada'
                      : actividad.entregada
                        ? 'entregada, sin corregir'
                        : 'sin entregar'}
                  </span>
                </span>

                <span
                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                    actividad.nota === null ? 'text-on-surface-variant' : 'text-on-surface'
                  }`}
                >
                  {actividad.nota === null ? '—' : actividad.nota}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Notas generales: el plan de competencias del curso */}
        <section>
          <h3 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
            <Notebook size={14} strokeWidth={1.75} className="shrink-0" />
            Notas por competencia
          </h3>

          {bloques.length === 0 ? (
            <p className="rounded-[12px] border border-outline-variant px-3.5 py-6 text-center text-[11px] font-medium text-on-surface-variant">
              El curso todavía no tiene competencias registradas.
            </p>
          ) : (
            <div className="space-y-3">
              {bloques.map(({ comp, notas, prom }) => {
                const logroComp = logroDe(prom)
                return (
                  <div key={comp.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 px-0.5">
                      <h4 className="min-w-0 truncate text-xs font-semibold text-on-surface">
                        {comp.label}
                      </h4>
                      <span className="flex shrink-0 items-center gap-2 text-[11px] font-medium text-on-surface-variant">
                        {logroComp && (
                          <span
                            className={`inline-flex h-[20px] items-center rounded-full px-2 text-[10px] font-semibold ${logroComp.clase}`}
                          >
                            {logroComp.sigla}
                          </span>
                        )}
                        <span className="font-semibold tabular-nums text-on-surface">
                          {etiquetaNota(prom)}
                        </span>
                      </span>
                    </div>

                    <ul className="overflow-hidden rounded-[12px] border border-outline-variant">
                      {notas.map(({ criterio, nota }) => (
                        <li
                          key={criterio.id}
                          className="flex items-center justify-between gap-3 border-b border-outline-variant/60 px-3.5 py-2 last:border-b-0"
                        >
                          <span className="min-w-0 truncate text-[11px] font-medium text-on-surface-variant">
                            {criterio.label}
                          </span>
                          <span
                            className={`shrink-0 text-xs font-semibold tabular-nums ${
                              nota === null ? 'text-on-surface-variant' : 'text-on-surface'
                            }`}
                          >
                            {nota === null ? 'Sin registrar' : nota}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
