import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'
import { ALTO_COLUMNA, ALTO_GRUPO, ANCHO_ALUMNO, altoFila, thBase } from '../academico/tabla'

/**
 * Esqueletos de las tres tablas del panel: cuentas, reportes de pagos y
 * notas.
 *
 * Son las pantallas donde la espera más se nota, porque una tabla vacía y una
 * tabla que todavía no llegó se ven exactamente igual: un marco con sus
 * cabeceras y nada debajo. El esqueleto separa las dos cosas.
 *
 * Las medidas de la tabla de notas salen de `components/academico/tabla.tsx`,
 * que es de donde las toma la tabla de verdad: así las dos se mueven juntas
 * si alguien cambia el alto de fila.
 */

/* ── Cuentas ─────────────────────────────────────────────────
   Gemela de `TablaCuentas`: filas corridas de 56px con la casilla, el
   retrato, dos renglones, cuatro columnas de texto y los controles. */
export function TablaCuentasEsqueleto({ filas = 8 }: { filas?: number }) {
  return (
    <ZonaEsqueleto
      que="las cuentas"
      className="overflow-x-auto rounded-[14px] bg-surface"
    >
      <table className="w-full min-w-[940px] border-collapse text-left">
        <thead>
          <tr className="border-b border-outline-variant">
            <th scope="col" className="w-10 px-3 py-0" />
            {/* Los rótulos de columna son de la interfaz y se escriben: sin
                ellos la tabla gris no diría qué está por llegar. */}
            {['Cuenta', 'Vínculo', 'Correo', 'Teléfono', 'Alta', 'Estado'].map(rotulo => (
              <th
                key={rotulo}
                scope="col"
                className="px-3 py-2.5 text-[11px] font-semibold text-on-surface-variant"
              >
                {rotulo}
              </th>
            ))}
            <th
              scope="col"
              className="w-[124px] px-3 py-2.5 text-right text-[11px] font-semibold text-on-surface-variant"
            >
              Controles
            </th>
          </tr>
        </thead>

        <tbody>
          {Array.from({ length: filas }, (_, i) => (
            <tr key={i} className="h-14 border-b border-outline-variant/60 last:border-b-0">
              <td className="px-3">
                <Esqueleto className="h-4 w-4 rounded" />
              </td>

              <td className="px-3">
                <span className="flex min-w-0 items-center gap-2.5">
                  <Esqueleto className="h-8 w-8 rounded-full" />
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <Esqueleto className="h-3 w-36" />
                    <Esqueleto className="h-2.5 w-20" />
                  </span>
                </span>
              </td>

              <td className="px-3">
                <Esqueleto className="h-3 w-24" />
              </td>
              <td className="px-3">
                <Esqueleto className="h-3 w-44" />
              </td>
              <td className="px-3">
                <Esqueleto className="h-3 w-24" />
              </td>
              <td className="px-3">
                <Esqueleto className="h-3 w-20" />
              </td>
              <td className="px-3">
                <Esqueleto className="h-[22px] w-20 rounded-full" />
              </td>
              <td className="px-3">
                <span className="flex items-center justify-end gap-1.5">
                  <Esqueleto className="h-7 w-7 rounded-[7px]" />
                  <Esqueleto className="h-7 w-7 rounded-[7px]" />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ZonaEsqueleto>
  )
}

/* ── Reportes de pagos ───────────────────────────────────────
   Gemela de `TablaReportes`: cada fila es su propia tarjeta —de ahí el
   `border-spacing-y-2`— y mide 58px. */
const COLUMNAS_REPORTE = [
  { label: 'Alumno', ancho: '28%' },
  { label: 'Aula', ancho: '10%' },
  { label: 'Correo', ancho: '22%' },
  { label: 'Último pago', ancho: '12%' },
  { label: 'Pagos', ancho: '8%' },
  { label: 'Estado', ancho: '12%' },
  { label: 'Controles', ancho: '8%' },
]

export function TablaReportesEsqueleto({ filas = 8 }: { filas?: number }) {
  return (
    <ZonaEsqueleto
      que="el reporte de pagos"
      className="overflow-x-auto rounded-[14px] bg-surface p-3"
    >
      <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-y-2">
        <colgroup>
          {COLUMNAS_REPORTE.map(c => (
            <col key={c.label} style={{ width: c.ancho }} />
          ))}
        </colgroup>

        <thead>
          <tr>
            {COLUMNAS_REPORTE.map(c => (
              <th
                key={c.label}
                scope="col"
                className={`px-3 pb-1 text-[11px] font-semibold text-on-surface-variant ${
                  c.label === 'Controles' ? 'text-right' : 'text-left'
                }`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {Array.from({ length: filas }, (_, i) => (
            <tr key={i}>
              <td className="h-[58px] border-y border-outline-variant bg-surface px-3 align-middle">
                <span className="flex min-w-0 items-center gap-2.5">
                  <Esqueleto className="h-8 w-8 rounded-full" />
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <Esqueleto className="h-3 w-36" />
                    <Esqueleto className="h-2.5 w-20" />
                  </span>
                </span>
              </td>

              {['w-14', 'w-44', 'w-24', 'w-10', 'w-24'].map((ancho, j) => (
                <td
                  key={j}
                  className="h-[58px] border-y border-outline-variant bg-surface px-3 align-middle"
                >
                  <Esqueleto className={`h-3 ${ancho}`} />
                </td>
              ))}

              <td className="h-[58px] border-y border-outline-variant bg-surface px-3 align-middle">
                <span className="flex items-center justify-end gap-1.5">
                  <Esqueleto className="h-7 w-7 rounded-[7px]" />
                  <Esqueleto className="h-7 w-7 rounded-[7px]" />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ZonaEsqueleto>
  )
}

/* ── Notas ───────────────────────────────────────────────────
   Gemela de `TablaNotas`: la nómina fija a la izquierda, dos filas de
   cabecera —competencias arriba, criterios debajo— y el par de columnas de
   cierre, Promedio y Logro. */
const ANCHO_NOTA = 92

export function TablaNotasEsqueleto({
  alumnos = 8,
  grupos = 3,
  columnas = 3,
}: {
  alumnos?: number
  grupos?: number
  columnas?: number
}) {
  const bloques = Array.from({ length: grupos }, () => columnas)

  return (
    <ZonaEsqueleto
      que="las notas"
      className="mt-3 min-h-0 flex-1 overflow-hidden rounded-[14px] border border-outline-variant"
    >
      <div className="h-full overflow-auto">
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              <th
                scope="col"
                rowSpan={2}
                style={{ width: ANCHO_ALUMNO, minWidth: ANCHO_ALUMNO }}
                className={`sticky left-0 top-0 z-40 border-r bg-surface px-4 text-left ${thBase}`}
              >
                Estudiante
              </th>

              {bloques.map((cuantas, i) => (
                <th
                  key={i}
                  scope="colgroup"
                  colSpan={cuantas + 1}
                  style={{ height: ALTO_GRUPO }}
                  className={`sticky top-0 z-20 border-l border-outline-variant bg-surface px-4 ${thBase}`}
                >
                  <span className="flex justify-center">
                    <Esqueleto className="h-2.5 w-28" />
                  </span>
                </th>
              ))}

              <th
                scope="col"
                rowSpan={2}
                style={{ width: ANCHO_NOTA, minWidth: ANCHO_NOTA }}
                className={`sticky top-0 z-20 whitespace-nowrap border-l border-outline-variant bg-surface px-3 text-center ${thBase}`}
              >
                Promedio
              </th>
              <th
                scope="col"
                rowSpan={2}
                className={`sticky top-0 z-20 whitespace-nowrap border-l border-outline-variant/60 bg-surface px-3 text-center ${thBase}`}
              >
                Logro
              </th>
            </tr>

            <tr>
              {bloques.flatMap((cuantas, i) =>
                Array.from({ length: cuantas + 1 }, (_, j) => (
                  <th
                    key={`${i}-${j}`}
                    scope="col"
                    style={{
                      top: ALTO_GRUPO,
                      height: ALTO_COLUMNA,
                      width: ANCHO_NOTA,
                      minWidth: ANCHO_NOTA,
                    }}
                    className={`sticky z-20 px-2 ${
                      j === cuantas
                        ? 'border-l border-outline-variant/60 bg-surface-container-low'
                        : `bg-surface ${j === 0 ? 'border-l border-outline-variant' : 'border-l border-outline-variant/60'}`
                    } ${thBase}`}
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
                {/* La ficha del alumno, fija a la izquierda como la de verdad */}
                <th
                  scope="row"
                  style={{ width: ANCHO_ALUMNO, minWidth: ANCHO_ALUMNO }}
                  className={`sticky left-0 z-10 border-b border-r border-outline-variant/60 bg-surface px-4 text-left ${altoFila}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Esqueleto className="h-8 w-8 rounded-full" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <Esqueleto className="h-3 w-32" />
                      <Esqueleto className="h-2.5 w-16" />
                    </span>
                  </span>
                </th>

                {bloques.flatMap((cuantas, i) =>
                  Array.from({ length: cuantas + 1 }, (_, j) => (
                    <td
                      key={`${i}-${j}`}
                      className={`border-b border-outline-variant/60 px-2 text-center ${altoFila} ${
                        j === cuantas
                          ? 'border-l border-outline-variant/60 bg-surface-container-low'
                          : j === 0
                            ? 'border-l border-outline-variant'
                            : 'border-l border-outline-variant/60'
                      }`}
                    >
                      <span className="flex justify-center">
                        <Esqueleto className="h-4 w-8" />
                      </span>
                    </td>
                  ))
                )}

                <td
                  className={`border-b border-l border-outline-variant/60 px-3 text-center ${altoFila}`}
                >
                  <span className="flex justify-center">
                    <Esqueleto className="h-4 w-8" />
                  </span>
                </td>
                <td
                  className={`border-b border-l border-outline-variant/60 px-3 text-center ${altoFila}`}
                >
                  <span className="flex justify-center">
                    <Esqueleto className="h-5 w-9 rounded-md" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ZonaEsqueleto>
  )
}
