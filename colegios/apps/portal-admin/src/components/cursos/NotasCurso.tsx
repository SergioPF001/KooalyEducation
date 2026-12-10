import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import { TablaNotasEsqueleto } from '../esqueletos/Tablas'
import {
  useAsignacionesDeCurso,
  useDesgloseDeNotas,
  type CeldaDesglose,
  type CursoPanel,
} from '../../datos'
import { logroDe } from '../../data/notas'
import {
  ALTO_COLUMNA,
  ALTO_GRUPO,
  CabeceraAlumno,
  CeldaAlumno,
  Chip,
  altoFila,
  lineaColumna,
  lineaGrupo,
  thBase,
} from '../academico/tabla'
import PestanasCurso from '../aulas/PestanasCurso'

/* ────────────────────────────────────────────────────────────
   Notas del curso: lo que sacó cada alumno en cada actividad.

   Es el desglose, no la boleta. La boleta —la nota por
   competencia de cada bimestre, con su logro— se lleva desde el
   aula, donde están todos los cursos del alumno juntos. Acá está
   lo que la alimenta: cada tarea y cada evaluación tal como la
   corrigió el docente, y si las tareas sin nota se entregaron.

   Es de solo lectura. Corregir una nota se hace en Actividades,
   dentro de la actividad, que es donde se ve la entrega entera.
   ──────────────────────────────────────────────────────────── */

/** Ancho de la columna de una actividad; entra el título en dos renglones. */
const ANCHO_ACTIVIDAD = 104

export default function NotasCurso({ curso, busqueda }: { curso: CursoPanel; busqueda: string }) {
  const { secciones, cargando: cargandoSecciones, error: errorSecciones } =
    useAsignacionesDeCurso(curso.id)

  const [elegida, setElegida] = useState<string | null>(null)
  /* La primera aula mientras no se elija otra: se deriva en el render en
     lugar de fijarla desde un efecto. */
  const activa = secciones.find(s => s.id === elegida) ?? secciones[0] ?? null

  const { grupos, filas, cargando, refrescando, error, recargar } = useDesgloseDeNotas(activa?.id)

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return filas
    return filas.filter(f => `${f.nombre} ${f.codigo}`.toLowerCase().includes(q))
  }, [filas, busqueda])

  const actividades = grupos.flatMap(g => g.actividades)
  /* Lo presentado que espera nota: es lo único de esta tabla que pide que
     alguien haga algo. */
  const sinCorregir = grupos
    .filter(g => g.calificable)
    .flatMap(g => g.actividades)
    .reduce(
      (total, a) =>
        total + filas.filter(f => f.celdas[a.id]?.entrego && f.celdas[a.id]?.nota === null).length,
      0
    )

  /* Una nota puesta desde el portal del docente relee esta tabla: el gris
     queda sobre la tabla y nada más —las pestañas y el resumen se quedan—. */
  const releyendo = useRefrescoVisible(refrescando)
  const primeraCarga =
    (cargandoSecciones && secciones.length === 0) || (cargando && filas.length === 0)

  return (
    <>
      {/* Resumen de la sección */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Notas por actividad</h2>
          <span className="text-[11px] font-medium text-on-surface-variant">
            La nota de la boleta se lleva desde el aula.
          </span>
        </div>
        {actividades.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Chip>
              {actividades.length} actividad{actividades.length === 1 ? '' : 'es'}
            </Chip>
            <Chip>
              {filas.length} alumno{filas.length === 1 ? '' : 's'}
            </Chip>
            {sinCorregir > 0 && <Chip>{sinCorregir} sin corregir</Chip>}
          </div>
        )}
      </div>

      {secciones.length > 1 && (
        <div className="shrink-0 pb-3">
          <PestanasCurso
            cursos={secciones.map(s => s.aula)}
            activo={activa?.aula ?? ''}
            onElegir={aula => setElegida(secciones.find(s => s.aula === aula)?.id ?? null)}
          />
        </div>
      )}

      {(errorSecciones || error) && (
        <EstadoCarga
          cargando={false}
          error={errorSecciones ?? error}
          recargar={recargar}
          que="las notas del curso"
        />
      )}

      {primeraCarga || releyendo ? (
        <TablaNotasEsqueleto />
      ) : !activa ? (
        <Vacio texto="Este curso todavía no se dicta en ninguna aula." />
      ) : actividades.length === 0 ? (
        <Vacio texto="Todavía no hay tareas ni evaluaciones publicadas en esta aula." />
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden rounded-[14px] border border-outline-variant">
          <div className="h-full overflow-auto">
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr>
                  <CabeceraAlumno />
                  {grupos.map(g => (
                    <th
                      key={g.tipo}
                      scope="colgroup"
                      colSpan={g.actividades.length}
                      style={{ height: ALTO_GRUPO }}
                      className={`sticky top-0 z-20 whitespace-nowrap bg-surface px-4 text-center font-semibold text-on-surface ${lineaGrupo} ${thBase}`}
                    >
                      {g.titulo}
                    </th>
                  ))}
                </tr>
                <tr>
                  {grupos.flatMap(g =>
                    g.actividades.map((a, i) => (
                      <th
                        key={a.id}
                        scope="col"
                        title={a.titulo}
                        style={{
                          top: ALTO_GRUPO,
                          height: ALTO_COLUMNA + 14,
                          width: ANCHO_ACTIVIDAD,
                          minWidth: ANCHO_ACTIVIDAD,
                          maxWidth: ANCHO_ACTIVIDAD,
                        }}
                        className={`sticky z-20 bg-surface px-2 text-center font-medium ${
                          i === 0 ? lineaGrupo : lineaColumna
                        } ${thBase}`}
                      >
                        <span className="line-clamp-2 leading-[13px] text-on-surface">
                          {a.titulo}
                        </span>
                        {a.cierre && (
                          <span className="mt-0.5 block text-[10px] leading-[13px] tabular-nums">
                            {a.cierre}
                          </span>
                        )}
                      </th>
                    ))
                  )}
                </tr>
              </thead>

              <tbody>
                {visibles.map(fila => (
                  <tr
                    key={fila.alumnoId}
                    className="group transition-colors hover:bg-surface-container-low"
                  >
                    <CeldaAlumno alumno={fila} />
                    {grupos.flatMap(g =>
                      g.actividades.map((a, i) => (
                        <td
                          key={a.id}
                          className={`border-b border-outline-variant/60 px-2 text-center ${altoFila} ${
                            i === 0 ? lineaGrupo : lineaColumna
                          }`}
                        >
                          <Resultado celda={fila.celdas[a.id]} calificable={g.calificable} />
                        </td>
                      ))
                    )}
                  </tr>
                ))}

                {visibles.length === 0 && (
                  <tr>
                    <td
                      colSpan={actividades.length + 1}
                      className="px-4 py-10 text-center text-xs font-medium text-on-surface-variant"
                    >
                      Ningún alumno coincide con la búsqueda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}

/** Una nota con un decimal solo si lo tiene: 15, 15,5. */
function numero(nota: number): string {
  return Number.isInteger(nota) ? String(nota) : nota.toFixed(1).replace('.', ',')
}

/**
 * Lo que sacó un alumno en una actividad.
 *
 * Tres casos que no se pueden confundir: la nota puesta, lo entregado que
 * todavía espera nota, y lo que no se presentó. En una tarea no calificada
 * no hay nota: solo si se entregó.
 */
function Resultado({ celda, calificable }: { celda?: CeldaDesglose; calificable: boolean }) {
  if (!celda || (!celda.entrego && celda.nota === null)) {
    return (
      <span aria-label="No presentó" className="text-xs text-on-surface-variant/60">
        —
      </span>
    )
  }

  if (!calificable) {
    return (
      <span aria-label="Entregó" className="inline-flex text-success">
        <Check size={15} strokeWidth={2.25} />
      </span>
    )
  }

  if (celda.nota === null) {
    return <span className="text-[10px] font-semibold text-warning">Sin nota</span>
  }

  const logro = logroDe(celda.nota)
  return (
    <span
      className={`inline-flex h-[22px] min-w-[34px] items-center justify-center rounded-full px-2 text-[11px] font-bold tabular-nums ${
        logro?.clase ?? 'text-on-surface'
      }`}
    >
      {numero(celda.nota)}
    </span>
  )
}

function Vacio({ texto }: { texto: string }) {
  return (
    <p className="rounded-[14px] border border-dashed border-outline-variant px-6 py-14 text-center text-xs font-medium text-on-surface-variant">
      {texto}
    </p>
  )
}
