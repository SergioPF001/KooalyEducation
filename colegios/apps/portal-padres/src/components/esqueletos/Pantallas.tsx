/**
 * Esqueletos del portal de apoderados.
 *
 * Las formas concretas viven acá, al lado de las pantallas que imitan, y no
 * en `@kooaly/api`: si la fila de un curso cambia de alto o la tarjeta de
 * deuda cambia de tipografía, su esqueleto tiene que cambiar en el mismo
 * commit. Uno que ya no se parece a lo que reemplaza promete una cosa y
 * aparece otra.
 *
 * Sirven para dos momentos: la primera carga, con la pantalla vacía, y la
 * relectura que dispara un cambio hecho desde otro portal —el docente pone
 * una nota, tesorería registra un pago—. En el segundo caso el gris se queda
 * en el bloque que se relee y el resto de la pantalla no se mueve.
 */
import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/** La tarjeta de curso del inicio, mientras llega la asignación del hijo. */
function TarjetaCursoEsqueleto() {
  return (
    <div className="flex flex-col rounded-3xl border border-outline-variant bg-surface p-4">
      <Esqueleto className="h-[26px] w-24 rounded-full" />
      <div className="flex flex-col gap-1.5 pt-2.5">
        <Esqueleto className="h-[18px] w-[85%]" />
        <Esqueleto className="h-[18px] w-[55%]" />
      </div>
      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <Esqueleto className="h-3 w-28" />
        <Esqueleto className="h-1.5 w-full rounded-full" />
      </div>
      <div className="pt-6">
        <div className="flex items-center gap-1.5 border-t border-outline-variant/70 pt-[18px]">
          <Esqueleto className="h-4 w-4 rounded-full" />
          <Esqueleto className="h-3.5 w-40" />
        </div>
      </div>
    </div>
  )
}

/** La grilla no salta cuando las tarjetas reales reemplazan al esqueleto. */
export function GrillaCursosEsqueleto({ tarjetas = 6 }: { tarjetas?: number }) {
  return (
    <ZonaEsqueleto que="los cursos">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-5">
        {Array.from({ length: tarjetas }, (_, i) => (
          <TarjetaCursoEsqueleto key={i} />
        ))}
      </div>
    </ZonaEsqueleto>
  )
}

/**
 * Las filas de cursos del expediente, plegadas.
 *
 * Gemela de la fila de `NotasPage`: el filo de color a la izquierda, el glifo
 * del área con el nombre y el docente debajo, y a la derecha la nota final
 * con su chevron.
 */
export function FilasNotasEsqueleto({ filas = 5 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="las notas" className="flex flex-col gap-3">
      {Array.from({ length: filas }, (_, i) => (
        <div
          key={i}
          className="relative overflow-hidden rounded-xl border border-outline-variant bg-surface"
        >
          {/* El filo del área: en la fila de verdad lleva el color del curso,
              que todavía no se sabe. */}
          <span
            aria-hidden
            className="absolute bottom-0 left-0 top-0 z-10 w-1 bg-surface-container-high"
          />
          <div className="flex w-full items-center justify-between gap-4 p-5 pl-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Esqueleto className="h-5 w-5 rounded-md" />
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Esqueleto className="h-4 w-[45%]" />
                <Esqueleto className="h-3 w-[28%]" />
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-5">
              <span className="flex flex-col items-end gap-1.5">
                <Esqueleto className="h-2.5 w-16" />
                <Esqueleto className="h-6 w-12" />
              </span>
              <Esqueleto className="h-4 w-4 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * La cifra grande de una tarjeta de resumen.
 *
 * Solo la cifra: el título y su explicación —«Deuda total», «Monto pendiente
 * de regularizar»— no esperan a la red, así que dejarlos en su sitio es lo
 * que hace que la tarjeta no se mueva cuando llega el número.
 */
export function CifraEsqueleto({ className = 'h-9 w-40' }: { className?: string }) {
  return <Esqueleto className={className} />
}
