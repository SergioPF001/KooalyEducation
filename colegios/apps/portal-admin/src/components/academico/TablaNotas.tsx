import { useMemo, useState } from 'react'
import type { AlumnoAdmin } from '../../datos'
import { NOTA_APROBATORIA, etiquetaNota, logroDe, promedio } from '../../data/notas'
import { BOTON_PRIMARIO } from '../ui/boton'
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
} from './tabla'
import { alumnosVisibles } from './tabla-utils'

/* ────────────────────────────────────────────────────────────
   Notas de un curso: una columna por evaluación agrupada bajo
   su cabecera —los criterios bajo su competencia, las entregas
   bajo «Actividades calificadas»—. La nómina queda fija a la
   izquierda y las cabeceras arriba, así se puede recorrer el
   ancho sin perder de vista al alumno.
   ──────────────────────────────────────────────────────────── */

/** Ancho de las columnas de nota y de promedio. */
const ANCHO_NOTA = 92

/** Máximo de caracteres de un criterio en la tabla; el resto no se ve. */
const MAX_ETIQUETA = 20
/** Una competencia general admite más texto que uno de sus criterios. */
const MAX_ETIQUETA_COMPETENCIA = 50

/** Recorta con puntos suspensivos; el texto completo sigue en el `title`. */
function truncar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max)}…` : texto
}

/** Columna de nota: la clave con la que se guarda y su rótulo. */
export type ColumnaNota = { id: string; label: string }

/** Bloque de columnas con su cabecera y su promedio. */
export type GrupoNotas = {
  id: string
  label: string
  columnas: ColumnaNota[]
  /** Sus notas vienen de otro lado —las tareas, de calificarlas— y acá solo se leen. */
  soloLectura?: boolean
  /** Si cuenta para el promedio del curso; sin decir, sí. Si no, va atenuado. */
  enPromedio?: boolean
}

export default function TablaNotas({
  curso: _curso,
  notas,
  grupos,
  promediosOficiales,
  resumen,
  alumnos: matriculados,
  busqueda,
  pestanas,
  onGuardarNota,
  onBorrarNota,
  cambiosPendientes = 0,
  guardandoCambios = false,
  onGuardarCambios,
  errorGuardado,
}: {
  /** Conservado para las vistas de curso que comparten esta tabla. */
  curso?: string
  /**
   * Notas por alumno y criterio, tal como las devuelve el servidor: la
   * corrección de una rúbrica si la hay, o la que administración cargó a
   * mano si no. Ambas viven en el mismo consolidado, así que esta tabla no
   * distingue de dónde salió cada una.
   */
  notas: Record<string, Record<string, number | null>>
  /** Columnas de la tabla, agrupadas por su cabecera. */
  grupos: GrupoNotas[]
  /**
   * El promedio oficial de cada alumno, el que calcula el servidor. El de una
   * fila que no está acá se calcula en pantalla con la misma regla.
   */
  promediosOficiales?: Record<string, number | null>
  /** Línea gris del encabezado: qué se está evaluando y quién lo dicta. */
  resumen: string
  alumnos: AlumnoAdmin[]
  busqueda: string
  /** Barra de pestañas que va entre el resumen y la tabla, si la hay. */
  pestanas?: React.ReactNode
  onGuardarNota?: (alumnoId: string, criterioId: string, nota: number) => void
  /** Deja la celda en blanco de nuevo; nada si la nota no admite borrarse. */
  onBorrarNota?: (alumnoId: string, criterioId: string) => void
  /** Cuántas celdas se editaron y todavía no se mandaron al servidor. */
  cambiosPendientes?: number
  guardandoCambios?: boolean
  onGuardarCambios?: () => void
  /** Mensaje del último intento de guardar que falló. */
  errorGuardado?: string | null
}) {
  /* La tabla sigue aceptando el curso porque la comparten dos vistas; el
     título ya se muestra en su cabecera externa. */
  void _curso
  const alumnos = useMemo(() => alumnosVisibles(matriculados, busqueda), [matriculados, busqueda])

  /**
   * Una fila por alumno con sus notas, el promedio de cada grupo y el del
   * curso.
   *
   * El del curso es el oficial del servidor cuando lo hay. Si no, se calcula
   * con su misma regla: el promedio de todas las notas de los grupos que
   * cuentan, cada criterio —o tarea— una vez. Antes era el promedio de los
   * promedios de cada competencia, y con competencias de distinto tamaño no
   * coincidía con el que veían el docente y el alumno.
   */
  const filas = useMemo(
    () =>
      alumnos.map(alumno => {
        const bloques = grupos.map(grupo => {
          const valores = grupo.columnas.map(col => notas[alumno.alumnoId]?.[col.id] ?? null)
          return { notas: valores, prom: promedio(valores) }
        })
        const cuentan = bloques.flatMap((b, i) => (grupos[i].enPromedio === false ? [] : b.notas))
        const oficial = promediosOficiales?.[alumno.alumnoId]
        return {
          alumno,
          bloques,
          prom: oficial !== undefined && oficial !== null ? oficial : promedio(cuentan),
        }
      }),
    [alumnos, grupos, notas, promediosOficiales]
  )

  const pendientes = filas.reduce(
    (total, fila) =>
      total +
      fila.bloques.reduce(
        (s, b, i) => s + (grupos[i].soloLectura ? 0 : b.notas.filter(n => n === null).length),
        0
      ),
    0
  )

  return (
    <>
      {/* Resumen de la sección */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Notas</h2>
          <span className="text-[11px] font-medium text-on-surface-variant">{resumen}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip>
            <span className="tabular-nums">{pendientes}</span> notas sin registrar
          </Chip>
          {/* Solo asoma cuando hay algo sin enviar: nada que guardar, ningún botón. */}
          {onGuardarCambios && cambiosPendientes > 0 && (
            <button
              type="button"
              onClick={onGuardarCambios}
              disabled={guardandoCambios}
              className={BOTON_PRIMARIO}
            >
              {guardandoCambios ? 'Guardando…' : 'Guardar'}
            </button>
          )}
        </div>
      </div>

      {errorGuardado && (
        <p className="-mt-1 pb-2 text-right text-[11px] font-medium text-error">{errorGuardado}</p>
      )}

      {pestanas}

      {/* Tabla de notas: se recorre a lo alto y a lo ancho dentro del marco */}
      <div className="mt-3 min-h-0 flex-1 overflow-hidden rounded-[14px] border border-outline-variant">
        <div className="h-full overflow-auto">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <CabeceraAlumno />

                {grupos.map(grupo => (
                  <th
                    key={grupo.id}
                    scope="colgroup"
                    colSpan={grupo.columnas.length + 1}
                    title={
                      grupo.enPromedio === false
                        ? `${grupo.label}: no cuentan para el promedio del curso`
                        : grupo.label
                    }
                    style={{ height: ALTO_GRUPO }}
                    className={`sticky top-0 z-20 whitespace-nowrap bg-surface px-4 text-center font-semibold ${
                      grupo.enPromedio === false ? 'text-on-surface-variant' : 'text-on-surface'
                    } ${lineaGrupo} ${thBase}`}
                  >
                    <span className={grupo.enPromedio === false ? 'opacity-55' : ''}>
                      {truncar(grupo.label, MAX_ETIQUETA_COMPETENCIA)}
                    </span>
                    {grupo.soloLectura && (
                      <span className="ml-1.5 text-[10px] font-medium text-on-surface-variant">
                        · {grupo.enPromedio === false ? 'fuera del promedio' : 'en el promedio'}
                      </span>
                    )}
                  </th>
                ))}

                <th
                  scope="col"
                  rowSpan={2}
                  style={{ width: ANCHO_NOTA, minWidth: ANCHO_NOTA }}
                  className={`sticky top-0 z-20 whitespace-nowrap bg-surface px-3 text-center ${lineaGrupo} ${thBase}`}
                >
                  Promedio
                </th>
              </tr>

              <tr>
                {grupos.flatMap(grupo => [
                  ...grupo.columnas.map((col, i) => (
                    <th
                      key={col.id}
                      scope="col"
                      title={col.label}
                      style={{
                        top: ALTO_GRUPO,
                        height: ALTO_COLUMNA,
                        width: ANCHO_NOTA,
                        minWidth: ANCHO_NOTA,
                      }}
                      className={`sticky z-20 bg-surface px-2 text-center font-medium ${
                        i === 0 ? lineaGrupo : lineaColumna
                      } ${thBase}`}
                    >
                      <span className={`block truncate ${grupo.enPromedio === false ? 'opacity-55' : ''}`}>
                        {truncar(col.label, MAX_ETIQUETA)}
                      </span>
                    </th>
                  )),
                  <th
                    key={`${grupo.id}-prom`}
                    scope="col"
                    title={`Promedio de ${grupo.label}`}
                    style={{
                      top: ALTO_GRUPO,
                      height: ALTO_COLUMNA,
                      width: ANCHO_NOTA,
                      minWidth: ANCHO_NOTA,
                    }}
                    className={`sticky z-20 bg-brand-a5 px-2 text-center text-[10px] font-semibold uppercase tracking-wide text-primary ${lineaColumna} ${thBase}`}
                  >
                    Prom.
                  </th>,
                ])}
              </tr>
            </thead>

            <tbody>
              {filas.map(({ alumno, bloques, prom }) => {
                const logro = logroDe(prom)
                return (
                  <tr
                    key={alumno.id}
                    className="group transition-colors hover:bg-surface-container-low"
                  >
                    <CeldaAlumno alumno={alumno} />

                    {bloques.flatMap((bloque, i) => {
                      const grupo = grupos[i]
                      const fuera = grupo.enPromedio === false
                      return [
                        ...bloque.notas.map((nota, j) => {
                          const columna = grupo.columnas[j]
                          return (
                            <CeldaNota
                              key={columna.id}
                              nota={nota}
                              alumnoId={alumno.alumnoId}
                              criterioId={columna.id}
                              /* Una tarea se califica desde la tarea, no acá. */
                              onGuardar={grupo.soloLectura ? undefined : onGuardarNota}
                              onBorrar={grupo.soloLectura ? undefined : onBorrarNota}
                              atenuada={fuera}
                              clase={j === 0 ? lineaGrupo : lineaColumna}
                            />
                          )
                        }),
                        <CeldaNota
                          key={`${grupo.id}-prom`}
                          nota={bloque.prom}
                          decimal
                          atenuada={fuera}
                          clase={`font-semibold ${lineaColumna} ${fuera ? '' : 'bg-brand-a5'}`}
                        />,
                      ]
                    })}

                    <td
                      style={{ width: ANCHO_NOTA, minWidth: ANCHO_NOTA }}
                      className={`${altoFila} border-b border-outline-variant/60 px-3 text-center text-xs font-bold tabular-nums transition-colors ${tonoNota(
                        prom
                      )} ${lineaGrupo}`}
                    >
                      <span className="flex items-center justify-center gap-1.5">
                        {etiquetaNota(prom)}
                        {logro && (
                          <span
                            title={logro.label}
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-4 ${logro.clase}`}
                          >
                            {logro.sigla}
                          </span>
                        )}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {filas.length === 0 && (
            <p className="px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
              Ningún alumno coincide con la búsqueda.
            </p>
          )}
        </div>
      </div>
    </>
  )
}

/** Tono de la nota: en rojo si desaprueba y apagado si está sin registrar. */
function tonoNota(nota: number | null) {
  if (nota === null) return 'text-on-surface-variant'
  return nota < NOTA_APROBATORIA ? 'text-error' : 'text-on-surface'
}

/**
 * Celda editable: la nota se escribe encima. Enter o salir del campo la
 * guardan; vaciarla y salir la borra, y la celda vuelve a quedar en blanco.
 */
function CeldaNota({
  nota,
  alumnoId,
  criterioId,
  onGuardar,
  onBorrar,
  decimal = false,
  atenuada = false,
  clase = '',
}: {
  nota: number | null
  alumnoId?: string
  criterioId?: string
  onGuardar?: (alumnoId: string, criterioId: string, nota: number) => void
  onBorrar?: (alumnoId: string, criterioId: string) => void
  /** Los promedios se muestran con un decimal; las notas, enteras. */
  decimal?: boolean
  /** No cuenta para el promedio: se lee, pero con menos fuerza. */
  atenuada?: boolean
  clase?: string
}) {
  return (
    <td
      style={{ width: ANCHO_NOTA, minWidth: ANCHO_NOTA }}
      className={`${altoFila} border-b border-outline-variant/60 px-2 text-center text-xs font-medium tabular-nums transition-colors ${
        atenuada ? 'text-on-surface-variant opacity-55' : tonoNota(nota)
      } ${clase}`}
    >
      {onGuardar && !decimal && alumnoId && criterioId ? (
        <NotaEditable
          /* La clave incluye la nota vigente: si otro portal la cambia y la
             fila se recarga, el campo arranca de nuevo en vez de seguir
             mostrando lo último que se tecleó acá. */
          key={nota ?? 'vacio'}
          valor={nota}
          onGuardar={v => onGuardar(alumnoId, criterioId, v)}
          onBorrar={onBorrar ? () => onBorrar(alumnoId, criterioId) : undefined}
        />
      ) : nota === null ? (
        '—'
      ) : decimal ? (
        etiquetaNota(nota)
      ) : (
        nota
      )}
    </td>
  )
}

function NotaEditable({
  valor,
  onGuardar,
  onBorrar,
}: {
  valor: number | null
  onGuardar: (nota: number) => void
  onBorrar?: () => void
}) {
  const [texto, setTexto] = useState(valor?.toString() ?? '')
  const guardar = () => {
    if (texto === '') {
      if (valor !== null && onBorrar) onBorrar()
      else setTexto(valor?.toString() ?? '')
      return
    }
    const n = Number(texto)
    if (Number.isFinite(n) && n >= 0 && n <= 20) onGuardar(n)
    else setTexto(valor?.toString() ?? '')
  }
  return <input value={texto} onChange={e => setTexto(e.target.value)} onBlur={guardar} onKeyDown={e => { if (e.key === 'Enter') { guardar(); e.currentTarget.blur() } }} aria-label="Editar nota" className="h-8 w-12 rounded-md bg-surface-container px-1 text-center outline-none focus:ring-2 focus:ring-primary" />
}
