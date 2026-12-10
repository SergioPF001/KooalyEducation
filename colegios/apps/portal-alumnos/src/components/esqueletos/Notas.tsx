import { TrendingUp } from 'lucide-react'
import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos de «Tus Notas»: las tarjetas de curso con sus competencias, el
 * recuadro del promedio general y las filas de los paneles laterales.
 *
 * La página reparte las tarjetas en columnas que se cuentan a partir del
 * ancho disponible, y ese cálculo ya está hecho cuando llega el esqueleto:
 * por eso este recibe cuántas columnas pintar en vez de decidirlo por su
 * cuenta. Así la lista de verdad aparece exactamente donde estaba la gris.
 */

/* ── Tarjeta de curso ────────────────────────────────────────
   Gemela de `TarjetaCurso` en pages/grades/NotasPage.tsx: cabecera con el
   glifo del área, el nombre y el promedio, y debajo las competencias. */
function TarjetaNotasEsqueleto({ competencias = 3 }: { competencias?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface">
      {/* Cabecera */}
      <div className="flex items-center gap-2.5 border-b border-outline-variant px-4 py-3">
        <Esqueleto className="h-8 w-8 rounded-lg" />
        <Esqueleto className="h-3.5 flex-1" />
        <Esqueleto className="h-5 w-9 rounded-md" />
      </div>

      {/* Competencias, plegadas: solo se ve la fila de cada una */}
      <div className="flex flex-col p-2">
        {Array.from({ length: competencias }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-2 py-2">
            <Esqueleto className="h-5 w-5 rounded-md" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Esqueleto className="h-3 w-[75%]" />
              <Esqueleto className="h-2.5 w-[45%]" />
            </span>
            <Esqueleto className="h-5 w-9 rounded-md" />
            <Esqueleto className="h-3.5 w-3.5 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Las columnas de tarjetas.
 *
 * `columnas` llega de la página porque el reparto lo decide un
 * `ResizeObserver` sobre el contenedor: duplicar ese cálculo acá daría un
 * número distinto en el primer render y las tarjetas saltarían de columna al
 * cargar.
 */
export function NotasEsqueleto({
  columnas = 3,
  porColumna = 2,
}: {
  columnas?: number
  porColumna?: number
}) {
  return (
    <ZonaEsqueleto que="tus notas">
      <div className="flex items-start justify-center gap-5">
        {Array.from({ length: columnas }, (_, col) => (
          <div key={col} className="flex w-full min-w-0 max-w-[300px] flex-1 flex-col gap-5">
            {Array.from({ length: porColumna }, (_, fila) => (
              /* Distinto número de competencias por tarjeta: todas iguales se
                 leen como una rejilla y no como una lista de cursos. */
              <TarjetaNotasEsqueleto key={fila} competencias={fila % 2 === 0 ? 3 : 4} />
            ))}
          </div>
        ))}
      </div>
    </ZonaEsqueleto>
  )
}

/**
 * El recuadro del promedio general.
 *
 * Mantiene el título y su glifo —«Promedio general» no depende de los datos,
 * igual que en los paneles de al lado— y deja en gris solo la cifra, el logro
 * y la frase que la explica.
 */
export function PromedioEsqueleto() {
  return (
    <ZonaEsqueleto
      que="tu promedio"
      className="rounded-xl border border-outline-variant bg-surface p-5"
    >
      <div className="flex items-center gap-2">
        <TrendingUp size={18} strokeWidth={2} className="shrink-0 text-primary" />
        <h2 className="flex-1 truncate text-[15px] font-bold leading-5 text-on-surface">
          Promedio general
        </h2>
      </div>

      <div className="mt-3 flex items-end gap-2">
        <Esqueleto className="h-9 w-20" />
        <Esqueleto className="mb-1.5 h-5 w-8 rounded-md" />
      </div>

      <div className="mt-2 flex flex-col gap-1.5">
        <Esqueleto className="h-3 w-full" />
        <Esqueleto className="h-3 w-[70%]" />
      </div>
    </ZonaEsqueleto>
  )
}

/**
 * Filas de un panel lateral: «Últimas calificadas», «Sin corregir», «Mañana».
 *
 * Solo el interior, porque el marco y el título del panel los pone
 * `PanelLateral` y no esperan a la red.
 */
export function FilasPanelEsqueleto({ filas = 4 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="el panel" className="flex flex-col">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="-mx-2 flex items-center gap-3 px-2 py-2.5">
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Esqueleto className="h-3 w-[70%]" />
            <Esqueleto className="h-2.5 w-[50%]" />
          </span>
          <Esqueleto className="h-5 w-9 rounded-md" />
        </div>
      ))}
    </ZonaEsqueleto>
  )
}
