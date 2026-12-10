import { useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import AvatarPersona from '../ui/AvatarPersona'
import type { AulaPanel as Aula } from '../../datos'
import type { Alumno } from '../../data/alumnos'
import { etiquetaNota, logroDe, promedio } from '../../data/notas'
import { Esqueleto, EstadoCarga, useRefrescoVisible, ZonaEsqueleto } from '@kooaly/api'
import { useAsignacionesDeAula, useDetalleNotasAlumno, usePeriodos } from '../../datos'
import SelectorBimestre from '../academico/SelectorBimestre'

/* ────────────────────────────────────────────────────────────
   Notas del alumno en el aula: un bloque por curso con su
   promedio y su logro, y dentro, las competencias con la nota de
   cada criterio. Es la misma lectura que la sección Notas, pero
   de arriba abajo y para un solo alumno.
   ──────────────────────────────────────────────────────────── */

export default function NotasAlumnoAula({
  aula,
  alumno,
  onCerrar,
}: {
  aula: Aula
  alumno: Alumno
  onCerrar: () => void
}) {
  /* Todos los cursos arrancan desplegados: el panel se lee de corrido y se
     recorre con la barra. Acá se guarda lo que el usuario haya plegado. */
  const [plegados, setPlegados] = useState<Set<string>>(() => new Set())

  /* Las notas de un bimestre por vez, como en la libreta: se elige cuál, y
     sin elegir es el que está en curso. */
  const { periodos, actual } = usePeriodos()
  const [bimestreElegido, setBimestre] = useState<string | null>(null)
  const periodo = periodos.find(p => p.id === bimestreElegido) ?? actual

  const alternar = (curso: string) =>
    setPlegados(previos => {
      const copia = new Set(previos)
      if (!copia.delete(curso)) copia.add(curso)
      return copia
    })

  /**
   * Cada curso con sus competencias y el promedio de sus criterios.
   *
   * Sale del mismo endpoint que la libreta del alumno y la del portal de
   * padres: una sola fuente, tres pantallas, y los tres números coinciden.
   */
  const {
    cursos: detalle,
    cargando,
    refrescando,
    error,
    recargar,
  } = useDetalleNotasAlumno(alumno.alumnoId, periodo?.id)

  /* Que el docente cierre una nota relee esta ficha. El gris se queda en la
     lista de cursos: el retrato, el nombre y el promedio general se quedan
     donde estaban, y con una respuesta rápida ni se ve. */
  const releyendo = useRefrescoVisible(refrescando)
  const enGris = (cargando && detalle.length === 0) || releyendo

  /* Quién dicta cada curso sale de las asignaciones del aula, que es donde
     vive esa relación. Antes se leía de una tabla escrita en el portal, así
     que un curso sin entrada ahí quedaba «Por asignar» aunque tuviera
     docente, y uno reasignado seguía enseñando al anterior. */
  const { asignaciones } = useAsignacionesDeAula(aula.id)
  const docenteDe = (curso: string) =>
    asignaciones.find(a => a.curso === curso)?.docente ?? 'Por asignar'

  const cursos = detalle.map(c => {
    const competencias = c.competencias.map(comp => {
      const notas = comp.criterios.map(criterio => ({
        criterio: { id: criterio.id, label: criterio.descripcion },
        nota: criterio.nota,
      }))
      return {
        comp: { id: comp.id, label: comp.descripcion },
        notas,
        prom: promedio(notas.map(n => n.nota)),
      }
    })

    return {
      curso: c.cursoNombre,
      competencias,
      prom: promedio(competencias.flatMap(x => x.notas.map(n => n.nota))),
    }
  })

  const general = promedio(cursos.map(c => c.prom))
  const logro = logroDe(general)

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-outline-variant lg:w-[360px]">
      {/* Solo el fallo: la franja de espera aparecía y desaparecía encima de
          la ficha y la empujaba entera cada vez que se recargaba. */}
      {error && (
        <div className="px-4 pt-3">
          <EstadoCarga cargando={false} error={error} recargar={recargar} que="las notas" />
        </div>
      )}

      {/* Quién es y cómo le va en el aula */}
      <header className="flex shrink-0 items-start gap-2.5 border-b border-outline-variant px-4 py-3">
        <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={36} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-on-surface">{alumno.nombre}</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
            {aula.nombre} · {alumno.codigo}
          </p>
        </div>

        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar el perfil del alumno"
          className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </header>

      <div className="flex shrink-0 items-center border-b border-outline-variant px-4 py-2">
        <SelectorBimestre
          periodos={periodos}
          valor={periodo?.id}
          enCurso={actual?.id}
          onCambio={setBimestre}
        />
      </div>

      {/* Promedio del aula: el de los promedios de sus cursos */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-4 py-2.5">
        <span className="text-[11px] font-medium text-on-surface-variant">
          Promedio general · {aula.cursos.length} cursos
        </span>

        <span className="flex items-center gap-2">
          {logro && (
            <span
              className={`inline-flex h-[20px] items-center rounded-full px-2 text-[10px] font-semibold ${logro.clase}`}
            >
              {logro.sigla}
            </span>
          )}
          <span className="text-sm font-bold tabular-nums text-on-surface">
            {etiquetaNota(general)}
          </span>
        </span>
      </div>

      {/* Un bloque por curso, desplegado; la lista se recorre con la barra */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {enGris ? (
          <ZonaEsqueleto que="las notas del alumno" className="flex flex-col">
            {Array.from({ length: 5 }, (_, i) => (
              <div
                key={i}
                className="flex items-center gap-2.5 border-b border-outline-variant/60 px-4 py-2.5 last:border-b-0"
              >
                <Esqueleto className="h-3.5 w-3.5 rounded-full" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Esqueleto className="h-3 w-[60%]" />
                  <Esqueleto className="h-2.5 w-[38%]" />
                </span>
                <Esqueleto className="h-[20px] w-8 rounded-full" />
                <Esqueleto className="h-3.5 w-7" />
              </div>
            ))}
          </ZonaEsqueleto>
        ) : (
          cursos.map(({ curso, competencias, prom }) => {
            const desplegado = !plegados.has(curso)
            const logroCurso = logroDe(prom)

            return (
              <div key={curso} className="border-b border-outline-variant/60 last:border-b-0">
                <button
                  type="button"
                  onClick={() => alternar(curso)}
                  aria-expanded={desplegado}
                  className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors ${
                    desplegado ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                  }`}
                >
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    className={`shrink-0 text-on-surface-variant transition-transform duration-200 ${
                      desplegado ? '' : '-rotate-90'
                    }`}
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-on-surface">
                      {curso}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-on-surface-variant">
                      {docenteDe(curso)}
                    </span>
                  </span>

                  {logroCurso && (
                    <span
                      className={`inline-flex h-[20px] shrink-0 items-center rounded-full px-2 text-[10px] font-semibold ${logroCurso.clase}`}
                    >
                      {logroCurso.sigla}
                    </span>
                  )}
                  <span className="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-on-surface">
                    {etiquetaNota(prom)}
                  </span>
                </button>

                {desplegado && (
                  <div className="space-y-2.5 px-4 pb-3">
                    {competencias.map(({ comp, notas, prom: promComp }) => (
                      <div key={comp.id}>
                        <div className="mb-1 flex items-baseline justify-between gap-2">
                          <p className="min-w-0 truncate text-[11px] font-semibold text-on-surface-variant">
                            {comp.label}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-on-surface">
                            {etiquetaNota(promComp)}
                          </span>
                        </div>

                        <ul className="overflow-hidden rounded-[10px] border border-outline-variant">
                          {notas.map(({ criterio, nota }) => (
                            <li
                              key={criterio.id}
                              className="flex items-center justify-between gap-2 border-b border-outline-variant/60 px-3 py-1.5 last:border-b-0"
                            >
                              <span className="min-w-0 truncate text-[11px] font-medium text-on-surface-variant">
                                {criterio.label}
                              </span>
                              <span
                                className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                                  nota === null ? 'text-on-surface-variant' : 'text-on-surface'
                                }`}
                              >
                                {nota === null ? 'Sin registrar' : nota}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
