import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos de la pantalla de inicio: la grilla de clases y el panel de
 * actividades de la semana.
 *
 * Copian la caja del componente real —el mismo radio, el mismo `p-4`, los
 * mismos separadores— para que al llegar los datos no se mueva nada. Lo único
 * que se sustituye es el texto por su bloque gris.
 */

/* ── Tarjeta de curso ────────────────────────────────────────
   Gemela de `TarjetaCurso` en components/cursos/TarjetaCurso.tsx. Si aquella
   cambia de alto, esta tiene que cambiar con ella. */
function TarjetaCursoEsqueleto() {
  return (
    <div className="flex flex-col rounded-3xl border border-outline-variant bg-surface p-4">
      {/* Estado: la píldora «En dictado» */}
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Esqueleto className="h-[26px] w-24 rounded-full" />
      </div>

      {/* Título — dos renglones, que es lo que ocupa el nombre de un curso */}
      <div className="flex flex-col gap-1.5 pt-2.5">
        <Esqueleto className="h-[18px] w-[85%]" />
        <Esqueleto className="h-[18px] w-[55%]" />
      </div>

      {/* Avance */}
      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <Esqueleto className="h-3 w-28" />
        <Esqueleto className="h-1.5 w-full rounded-full" />
      </div>

      {/* Pie: a cuántos alumnos se dicta, detrás de su filete */}
      <div className="pt-6">
        <div className="flex items-center gap-1.5 border-t border-outline-variant/70 pt-[18px]">
          <Esqueleto className="h-4 w-4 rounded-full" />
          <Esqueleto className="h-3.5 w-44" />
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
    <ZonaEsqueleto que="tus clases">
      {/* Misma cuenta de columnas que la grilla de verdad. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-5">
        {Array.from({ length: tarjetas }, (_, i) => (
          <TarjetaCursoEsqueleto key={i} />
        ))}
      </div>
    </ZonaEsqueleto>
  )
}

/* ── Actividades de la semana ────────────────────────────────
   Gemela de `TarjetaActividad` en components/dashboard/ActividadesSemanales. */
function FilaActividadEsqueleto() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface p-3">
      {/* El cuadro del día */}
      <Esqueleto className="h-11 w-11 rounded-lg" />

      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-start justify-between gap-2">
          <Esqueleto className="h-3.5 w-[60%]" />
          <Esqueleto className="h-4 w-16 rounded-md" />
        </span>
        <Esqueleto className="h-2.5 w-[45%]" />
        <Esqueleto className="h-2.5 w-[35%]" />
      </span>
    </div>
  )
}

/**
 * Las filas del panel de actividades.
 *
 * Solo las filas: la cabecera del panel —el icono, «Actividades semanales» y
 * «Ver más»— es texto fijo que no espera a nadie, así que se pinta enseguida
 * y no se tapa con un bloque gris.
 */
export function FilasActividadesEsqueleto({ filas = 4 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="tus actividades" className="flex flex-col gap-2.5">
      {Array.from({ length: filas }, (_, i) => (
        <FilaActividadEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}
