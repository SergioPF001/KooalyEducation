import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueleto del listado de tareas.
 *
 * Gemelo de `Fila` en pages/tareas/TareasPage.tsx: una sola caja con las filas
 * separadas por el borde superior de cada una —ni filete suelto arriba ni
 * abajo—, y dentro de cada fila el cuadro de la fecha, el título, el curso,
 * el recuento de entregas y el botón de corregir de la derecha.
 *
 * Ancho de la caja completo, como el listado: si el esqueleto fuera más
 * angosto, al cargar la lista se ensancharía de golpe.
 */
export function ListaTareasEsqueleto({ filas = 5 }: { filas?: number }) {
  return (
    <ZonaEsqueleto
      que="tus actividades por corregir"
      className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-surface"
    >
      {Array.from({ length: filas }, (_, i) => (
        <div
          key={i}
          className={`flex items-center gap-4 px-4 py-3 ${
            i === 0 ? '' : 'border-t border-outline-variant'
          }`}
        >
          {/* Fecha: el día grande y el mes debajo */}
          <div className="flex min-w-12 flex-col items-center gap-1 px-2.5">
            <Esqueleto className="h-5 w-7" />
            <Esqueleto className="h-3 w-8" />
          </div>

          {/* Título y datos del curso */}
          <div className="flex min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:items-center">
            <Esqueleto className="h-3.5 w-[55%] lg:flex-1" />

            <div className="flex shrink-0 items-center gap-4">
              <span className="flex items-center gap-1.5">
                <Esqueleto className="h-6 w-6 rounded-full" />
                <Esqueleto className="h-3 w-24" />
              </span>
              <Esqueleto className="hidden h-3 w-28 xl:block" />
              <Esqueleto className="h-3 w-12" />
            </div>
          </div>

          {/* Acción */}
          <Esqueleto className="h-8 w-28 rounded-md" />
        </div>
      ))}
    </ZonaEsqueleto>
  )
}
