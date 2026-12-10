import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueleto de la matriz de calificaciones.
 *
 * Es la pantalla donde más se nota la espera: la tabla llega en tres tramos
 * —los cursos del docente, la nómina de la sección y las notas ya puestas— y
 * hasta que están los tres no hay nada que pintar. Sin esqueleto, la página
 * pasa de un título suelto a una tabla de mil píxeles de alto.
 *
 * Reproduce el armazón de la tabla de verdad: la columna fija del estudiante
 * a la izquierda, dos filas de cabecera —competencias arriba, criterios
 * debajo—, la columna de promedio a la derecha y las filas de 52px con el
 * retrato, el nombre y el código.
 */
const ALTO_FILA = 'h-[52px]'

export function MatrizNotasEsqueleto({
  alumnos = 8,
  competencias = 3,
  criterios = 3,
}: {
  alumnos?: number
  competencias?: number
  criterios?: number
}) {
  /* Por competencia van sus criterios más su promedio; al final, el promedio
     del curso. Es la misma cuenta que hace la tabla para el `colSpan`. */
  const columnas = Array.from({ length: competencias }, () => criterios)

  return (
    <ZonaEsqueleto
      que="las notas"
      className="overflow-hidden rounded-[7px] bg-white dark:bg-surface"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-0">
          <thead>
            {/* Fila 1: las competencias, cada una sobre sus criterios */}
            <tr>
              <th
                scope="col"
                rowSpan={2}
                className="sticky left-0 z-20 h-[42px] min-w-[260px] border-b border-r border-outline-variant bg-surface-container-low px-4 text-left align-middle text-[11px] font-semibold text-on-surface-variant"
              >
                Estudiante
              </th>

              {columnas.map((cuantos, idx) => (
                <th
                  key={idx}
                  scope="colgroup"
                  colSpan={cuantos + 1}
                  className={`h-9 border-b border-outline-variant bg-surface-container-low px-3 ${
                    idx > 0 ? 'border-l' : ''
                  }`}
                >
                  <span className="flex justify-center">
                    <Esqueleto className="h-3 w-32" />
                  </span>
                </th>
              ))}

              <th
                scope="col"
                rowSpan={2}
                className="h-[42px] min-w-[104px] border-b border-l border-outline-variant bg-surface-container-low px-4 text-center align-middle text-[11px] font-semibold text-on-surface-variant"
              >
                Promedio
              </th>
            </tr>

            {/* Fila 2: los criterios y el «Prom.» de cada competencia */}
            <tr>
              {columnas.map((cuantos, idx) =>
                Array.from({ length: cuantos + 1 }, (_, j) => (
                  <th
                    key={`${idx}-${j}`}
                    scope="col"
                    className={`h-9 min-w-[96px] border-b border-outline-variant bg-surface-container-low px-2 ${
                      j === 0 && idx > 0 ? 'border-l' : ''
                    } ${j === cuantos ? 'border-l' : ''}`}
                  >
                    <span className="flex justify-center">
                      <Esqueleto className="h-2.5 w-14" />
                    </span>
                  </th>
                ))
              )}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: alumnos }, (_, fila) => (
              <tr key={fila}>
                {/* El estudiante: el mismo índice, retrato y dos renglones */}
                <td
                  className={`sticky left-0 z-10 ${ALTO_FILA} border-b border-r border-outline-variant/60 bg-surface px-4`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Esqueleto className="h-2.5 w-5" />
                    <Esqueleto className="h-8 w-8 rounded-full" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <Esqueleto className="h-3 w-36" />
                      <Esqueleto className="h-2.5 w-20" />
                    </span>
                  </span>
                </td>

                {columnas.map((cuantos, idx) =>
                  Array.from({ length: cuantos + 1 }, (_, j) => (
                    <td
                      key={`${idx}-${j}`}
                      className={`${ALTO_FILA} border-b border-outline-variant/60 px-1.5 ${
                        j === 0 && idx > 0 ? 'border-l' : ''
                      } ${j === cuantos ? 'border-l bg-brand-a5' : ''}`}
                    >
                      <span className="flex justify-center">
                        {/* La casilla de nota mide 36px de ancho; el promedio
                            es solo texto, así que va más angosto. */}
                        <Esqueleto
                          className={j === cuantos ? 'h-4 w-7' : 'h-7 w-9 rounded-[7px]'}
                        />
                      </span>
                    </td>
                  ))
                )}

                <td className={`${ALTO_FILA} border-b border-l border-outline-variant/60 px-4`}>
                  <span className="flex justify-center">
                    <Esqueleto className="h-4 w-8" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pie de la tabla: los controles son reales y no esperan a nadie, pero
          el recuento sí, así que se deja su hueco. */}
      <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
        <Esqueleto className="h-3 w-48" />
        <Esqueleto className="h-3 w-40" />
      </div>
    </ZonaEsqueleto>
  )
}
