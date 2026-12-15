import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos de la pantalla de inicio: la grilla de cursos.
 *
 * Copian la caja del componente real —el mismo radio, el mismo `p-4`, los
 * mismos separadores— para que al llegar los datos no se mueva nada. Lo único
 * que se sustituye es el texto por su bloque gris.
 */

/* ── Tarjeta de curso ────────────────────────────────────────
   Gemela de `TarjetaCurso` en pages/dashboard/HomePage.tsx. Si aquella cambia
   de alto, esta tiene que cambiar con ella. */
function TarjetaCursoEsqueleto() {
  return (
    <div className="flex flex-col rounded-3xl border border-outline-variant bg-surface p-4">
      {/* Estado: la píldora «En cursada» */}
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Esqueleto className="h-[26px] w-24 rounded-full" />
      </div>

      {/* Título — dos renglones, que es lo que ocupa el nombre de un curso */}
      <div className="flex flex-col gap-1.5 pt-2.5">
        <Esqueleto className="h-[18px] w-[85%]" />
        <Esqueleto className="h-[18px] w-[55%]" />
      </div>

      {/* Progreso */}
      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <Esqueleto className="h-3 w-28" />
        <Esqueleto className="h-1.5 w-full rounded-full" />
      </div>

      {/* Pie: el docente, detrás de su filete */}
      <div className="pt-6">
        <div className="flex items-center gap-1.5 border-t border-outline-variant/70 pt-[18px]">
          <Esqueleto className="h-4 w-4 rounded-full" />
          <Esqueleto className="h-3.5 w-40" />
        </div>
      </div>
    </div>
  )
}

/**
 * La grilla entera.
 *
 * Seis tarjetas: las que llenan dos filas en un portátil, que es donde se
 * mira el portal. Menos dejaría un hueco evidente debajo y más alargaría la
 * página para luego encogerla.
 */
export function GrillaCursosEsqueleto({ tarjetas = 6 }: { tarjetas?: number }) {
  return (
    <ZonaEsqueleto que="tus cursos">
      {/* Misma cuenta de columnas que la grilla de verdad. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-5">
        {Array.from({ length: tarjetas }, (_, i) => (
          <TarjetaCursoEsqueleto key={i} />
        ))}
      </div>
    </ZonaEsqueleto>
  )
}
