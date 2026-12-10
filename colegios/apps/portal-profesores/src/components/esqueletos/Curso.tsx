import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos del material de un curso: el temario de la izquierda y el
 * editor de la derecha.
 *
 * Son las dos piezas que llegan por red y en dos momentos distintos: primero
 * el plan del curso —de ahí el temario— y después el cuerpo del contenido que
 * se abre. Por eso son dos esqueletos separados y no uno: cuando el temario
 * ya está, no hay que volver a taparlo porque se esté abriendo una clase.
 */

/* Gemelo de `TarjetaBimestre` cerrada: el anillo de avance, la unidad, el
   título y el conteo de contenidos. */
function BimestreEsqueleto() {
  return (
    <div className="shrink-0 overflow-hidden rounded-2xl bg-surface shadow-sm dark:bg-surface-container-lowest">
      <div className="flex w-full items-center gap-2.5 px-3.5 py-3">
        {/* El anillo de avance mide 34px de diámetro. */}
        <Esqueleto className="h-[34px] w-[34px] rounded-full" />

        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Esqueleto className="h-3 w-16" />
          <Esqueleto className="h-3.5 w-[75%]" />
        </span>

        <Esqueleto className="h-4 w-4 rounded" />
      </div>
    </div>
  )
}

/**
 * El temario.
 *
 * Va dentro de la caja que ya dibuja la página, debajo de la franja de
 * filtros: esos chips son controles y no esperan a nadie. Cuatro bimestres es
 * justo el año lectivo peruano, así que el esqueleto acierta el alto exacto
 * en el caso normal.
 */
export function TemarioEsqueleto({ bimestres = 4 }: { bimestres?: number }) {
  return (
    <ZonaEsqueleto que="el material del curso" className="flex flex-col gap-3">
      {Array.from({ length: bimestres }, (_, i) => (
        <BimestreEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * El cuerpo de una clase, mientras se lee para editarla.
 *
 * El editor monta con el texto ya cargado, así que hasta que llega no hay
 * nada que enseñar. El esqueleto ocupa el alto de unos párrafos para que el
 * cuerpo no entre de golpe empujando la página.
 */
export function ContenidoEsqueleto() {
  return (
    <ZonaEsqueleto que="el contenido" className="flex flex-col gap-[15px]">
      <LineasEsqueleto lineas={4} />
      {/* Un bloque de material —una imagen, un recuadro de código, una cita— */}
      <Esqueleto className="h-40 w-full rounded-xl" />
      <LineasEsqueleto lineas={3} />
    </ZonaEsqueleto>
  )
}
