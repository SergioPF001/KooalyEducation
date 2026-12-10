import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos del tablero de inicio.
 *
 * Acá el esqueleto resuelve algo peor que un hueco: `useTablero` devuelve
 * siempre los cinco indicadores, con ceros mientras no hay datos, así que sin
 * esto la pantalla arranca enseñando «S/ 0.00 · Tasa de cobranza 0.0%» como
 * si fueran cifras reales. Un cero inventado es peor que un rectángulo gris:
 * el gris dice «todavía no», el cero dice «esto vale cero».
 */

/* Mismo marco que `StatTile` en pages/dashboard/HomePage.tsx: sin borde, la
   sombra suave es la que la despega del lienzo. */
const CARD = 'rounded-[14px] bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.03)]'

function IndicadorEsqueleto() {
  return (
    <article className={`${CARD} flex flex-col p-[18px]`}>
      <div className="flex items-center gap-2.5">
        <Esqueleto className="h-[18px] w-[18px] rounded" />
        <Esqueleto className="h-2.5 w-28" />
      </div>

      {/* La cifra grande: 30px de alto */}
      <Esqueleto className="mt-3.5 h-[30px] w-32" />
      <Esqueleto className="mt-1.5 h-2.5 w-40" />

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant pt-3">
        <Esqueleto className="h-3 w-16" />
        <Esqueleto className="h-3 w-12" />
      </div>
    </article>
  )
}

/** Los cinco indicadores de tesorería, en la misma rejilla que los de verdad. */
export function IndicadoresEsqueleto({ cuantos = 5 }: { cuantos?: number }) {
  return (
    <ZonaEsqueleto
      que="los indicadores"
      className="grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {Array.from({ length: cuantos }, (_, i) => (
        <IndicadorEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * Las filas de cuentas de la tarjeta «Usuarios».
 *
 * Solo las filas: la cabecera de la tarjeta y el selector de rol son
 * controles, y el rótulo de las columnas es texto fijo.
 */
export function FilasCuentasEsqueleto({ filas = 5 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="las cuentas" className="mb-4 flex flex-col">
      {Array.from({ length: filas }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-outline-variant/60 px-1.5 py-2.5 last:border-b-0"
        >
          <Esqueleto className="h-9 w-9 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Esqueleto className="h-3 w-[55%]" />
            <Esqueleto className="h-2.5 w-[70%]" />
          </div>
          <Esqueleto className="h-2.5 w-14" />
        </div>
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * El total del rol seleccionado, encima del listado.
 *
 * Va aparte de las filas porque es la cifra, y la cifra es justamente lo que
 * no conviene enseñar en cero mientras se calcula.
 */
export function TotalRolEsqueleto() {
  return (
    <div className="mt-4 flex items-baseline gap-2">
      <Esqueleto className="h-5 w-10" />
      <Esqueleto className="h-2.5 w-32" />
      <Esqueleto className="ml-auto h-2.5 w-10" />
    </div>
  )
}

/**
 * El gráfico de ocupación de la tarjeta «Aulas».
 *
 * Los anillos se dibujan sobre las aulas, y sin ellas la media da 0: la
 * tarjeta abría anunciando «0% de ocupación», que es una afirmación falsa y
 * no un hueco. El disco gris ocupa el mismo sitio que los anillos y la
 * leyenda mantiene sus tres renglones, uno por nivel.
 */
export function OcupacionEsqueleto() {
  return (
    <ZonaEsqueleto
      que="la ocupación de las aulas"
      className="flex min-h-0 flex-1 flex-col justify-center gap-6 py-5"
    >
      {/* Los anillos: el mayor mide 176px de diámetro en su caja de 252px */}
      <div className="mx-auto w-full max-w-[252px]">
        <div className="flex aspect-square items-center justify-center">
          <Esqueleto className="h-full w-full rounded-full" />
        </div>
      </div>

      {/* Leyenda: Inicial, Primaria y Secundaria */}
      <div className="space-y-0.5">
        {Array.from({ length: 3 }, (_, i) => (
          <span key={i} className="flex items-center gap-1.5 px-1.5 py-[7px]">
            <Esqueleto className="h-2 w-2 rounded-full" />
            <Esqueleto className="h-3 w-20" />
            <Esqueleto className="h-3 w-14" />
            <Esqueleto className="ml-auto h-3 w-8" />
          </span>
        ))}
      </div>
    </ZonaEsqueleto>
  )
}

/** Alturas de las barras grises: un perfil cualquiera, no un dato. */
const PERFIL_BARRAS = [38, 62, 54, 80, 70, 88, 66, 92, 74]

/**
 * El gráfico de la tarjeta «Tesorería»: la cifra del año, las barras y la
 * leyenda de tres series.
 *
 * Sin él la tarjeta abría con el aviso de «todavía no hay cobros», que es una
 * afirmación y no un hueco: mientras la serie no llega no se sabe si hay.
 */
export function BarrasEsqueleto() {
  return (
    <ZonaEsqueleto que="la recaudación" className="flex min-h-0 flex-1 flex-col gap-5 py-4">
      <div className="flex items-baseline gap-2">
        <Esqueleto className="h-5 w-20" />
        <Esqueleto className="h-2.5 w-28" />
      </div>

      <div className="flex h-[168px] items-end gap-1.5 pl-11">
        {PERFIL_BARRAS.map((alto, i) => (
          <div key={i} className="flex flex-1 justify-center">
            <Esqueleto
              className="w-full max-w-[18px] rounded-t-[4px]"
              style={{ height: `${alto}%` }}
            />
          </div>
        ))}
      </div>

      <div className="space-y-0.5">
        {Array.from({ length: 3 }, (_, i) => (
          <span key={i} className="flex items-center gap-1.5 px-1.5 py-[7px]">
            <Esqueleto className="h-2 w-2 rounded-full" />
            <Esqueleto className="h-3 w-20" />
            <Esqueleto className="ml-auto h-3 w-14" />
          </span>
        ))}
      </div>
    </ZonaEsqueleto>
  )
}
