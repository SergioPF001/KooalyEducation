import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos de la página de un curso: el temario de la izquierda y el lector
 * de la derecha.
 *
 * Son las dos piezas que llegan por red y en dos momentos distintos: primero
 * el plan del curso —de ahí el temario— y después el cuerpo de la lección que
 * se abre. Por eso son dos esqueletos separados y no uno: cuando el temario
 * ya está, no hay que volver a taparlo porque se esté leyendo una lección.
 */

/* Gemelo de `TarjetaModulo` cerrada: el anillo de avance, la unidad, el
   título y el conteo de lecciones. */
function ModuloEsqueleto() {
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
 * filtros: esos chips son controles y no esperan a nadie. Cuatro módulos es
 * lo que entra sin desplazar en un portátil.
 */
export function TemarioEsqueleto({ modulos = 4 }: { modulos?: number }) {
  return (
    <ZonaEsqueleto que="el temario" className="flex flex-col gap-3">
      {Array.from({ length: modulos }, (_, i) => (
        <ModuloEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * El cuerpo de una lección.
 *
 * Reemplaza al «Cargando la lección…» que había antes. La diferencia importa:
 * el texto dejaba el lector en blanco y el contenido entraba de golpe
 * empujando la página; el esqueleto ya ocupa el alto de unos párrafos, así
 * que al llegar el material solo se rellena.
 *
 * La unidad, el título y los dos botones de acción no se tapan: esos vienen
 * con el temario y ya están en pantalla cuando se pide el cuerpo.
 */
export function LeccionEsqueleto() {
  return (
    <ZonaEsqueleto que="la lección" className="flex flex-col gap-[15px]">
      <LineasEsqueleto lineas={4} />
      {/* Un bloque de material —una imagen, un recuadro de código, una cita— */}
      <Esqueleto className="h-40 w-full rounded-xl" />
      <LineasEsqueleto lineas={3} />
    </ZonaEsqueleto>
  )
}

/**
 * La cabecera de un lector —rótulo, título y acciones— mientras se sabe qué se
 * abrió pero aún no se tiene el esquema del curso que la describe.
 */
function CabeceraLectorEsqueleto() {
  return (
    <div className="flex flex-col gap-2 pb-[15px]">
      <Esqueleto className="h-6 w-40 rounded-full" />
      <Esqueleto className="h-7 w-[60%]" />
    </div>
  )
}

/**
 * El lector entero, para cuando todavía no hay ni esquema ni cuerpo: al entrar
 * al curso, y mientras baja el paquete de la pantalla que se abre. Ocupa el
 * mismo sitio que el lector real —con el mismo relleno—, así que al llegar
 * nada se mueve.
 */
export function LectorEsqueleto() {
  return (
    <div className="flex flex-col p-4">
      <CabeceraLectorEsqueleto />
      <LeccionEsqueleto />
    </div>
  )
}

/**
 * Una tarea al abrirla: la consigna arriba y, debajo, la caja donde se
 * entrega. Su cabecera viene del esquema y no se tapa; esto es lo que llega
 * con el detalle.
 */
export function TareaEsqueleto() {
  return (
    <ZonaEsqueleto que="la tarea" className="flex flex-col gap-5 p-4">
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-6 w-28 rounded-full" />
        <Esqueleto className="h-7 w-[65%]" />
        <Esqueleto className="h-4 w-48" />
      </div>
      <LineasEsqueleto lineas={4} />
      <Esqueleto className="h-32 w-full rounded-xl" />
      <div className="flex justify-end">
        <Esqueleto className="h-9 w-28 rounded-[7px]" />
      </div>
    </ZonaEsqueleto>
  )
}

/** Un aviso al abrirlo: título, fecha y unos párrafos. */
export function AnuncioEsqueleto() {
  return (
    <ZonaEsqueleto que="el aviso" className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-6 w-24 rounded-full" />
        <Esqueleto className="h-7 w-[55%]" />
        <Esqueleto className="h-3.5 w-36" />
      </div>
      <LineasEsqueleto lineas={5} />
    </ZonaEsqueleto>
  )
}

/** La portada de una evaluación: título centrado, resumen y el botón de empezar. */
export function EvaluacionEsqueleto() {
  return (
    <ZonaEsqueleto que="la evaluación" className="flex flex-col items-center gap-4 p-10">
      <Esqueleto className="h-16 w-16 rounded-full" />
      <Esqueleto className="h-7 w-64" />
      <Esqueleto className="h-4 w-80 max-w-full" />
      <Esqueleto className="h-10 w-36 rounded-[7px]" />
    </ZonaEsqueleto>
  )
}
