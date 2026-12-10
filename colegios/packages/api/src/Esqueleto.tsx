/**
 * Esqueletos de carga.
 *
 * Un esqueleto es el molde de lo que está por llegar: ocupa el mismo sitio,
 * con la misma forma, para que cuando entren los datos nada se mueva. Esa es
 * toda la diferencia con el spinner de `EstadoCarga` —que sigue existiendo y
 * sigue haciendo falta—: el spinner dice «espera», el esqueleto dice «acá va
 * a haber tres tarjetas de este tamaño».
 *
 * ── Cuándo va cada uno ──────────────────────────────────────
 *
 * El esqueleto es para la **primera** carga, cuando la pantalla está vacía.
 * En una recarga ya hay contenido leído, y cambiarlo por bloques grises borra
 * lo que la persona estaba mirando y le hace perder el sitio: ahí manda
 * `EstadoCarga`, que es una franja discreta encima y no toca el contenido.
 *
 * La condición que se repite en todas las pantallas es, entonces:
 *
 *     cargando && lista.length === 0 ? <Esqueleto/> : <ListaDeVerdad/>
 *
 * ── Por qué las piezas son tan pocas ────────────────────────
 *
 * Acá viven solo las tres que no dependen de ninguna pantalla: el bloque, el
 * párrafo y el envoltorio que lo anuncia. Las formas concretas —la tarjeta de
 * curso, la fila de tarea, la tabla de cuentas— viven en el portal que las
 * usa, al lado del componente que imitan, porque si el original cambia de
 * alto o de columnas su esqueleto tiene que cambiar en el mismo commit. Un
 * esqueleto que ya no se parece a lo que reemplaza es peor que no tenerlo:
 * promete una cosa y aparece otra.
 */
import type { CSSProperties, ReactNode } from 'react'

/**
 * Un bloque gris con el latido.
 *
 * `className` fija la medida, que es lo único que cambia de un uso a otro:
 * `h-4 w-32`, `h-10 w-10 rounded-full`… El radio por omisión es el de un
 * rótulo de texto, y quien quiera otro lo escribe en su clase.
 *
 * `style` está para las medidas que salen de una cuenta y no de la escala de
 * Tailwind —el alto de un bloque del calendario, por ejemplo, que es una
 * fracción de la hora—. Para todo lo demás va la clase.
 *
 * Va `aria-hidden` porque no es contenido: quien no ve la pantalla no gana
 * nada oyendo «imagen» veinte veces. El anuncio lo da una sola vez
 * `ZonaEsqueleto`, que es quien envuelve al conjunto.
 */
export function Esqueleto({
  className = '',
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  /*
   * El radio por omisión se omite cuando quien llama trae el suyo.
   *
   * En Tailwind el orden de las clases en el atributo no decide nada: quien
   * gana es la que sale más abajo en la hoja generada, y ahí `rounded-md` va
   * después de `rounded-full`. Así que `rounded-md` en la base ganaba siempre,
   * y todos los retratos redondos de los esqueletos salían cuadrados con la
   * esquina apenas matada.
   *
   * Se resuelve acá y no en cada uso —con `!rounded-full` en ochenta sitios—
   * porque el problema es de esta pieza: una base que pisa lo que le pasan no
   * es una base.
   */
  const radio = /(^|\s)rounded(-|$)/.test(className) ? '' : 'rounded-md'

  return (
    <span
      aria-hidden
      style={style}
      className={`block shrink-0 animate-pulse ${radio} bg-surface-container-high motion-reduce:animate-none ${className}`}
    />
  )
}

/**
 * Varias líneas seguidas, como un párrafo.
 *
 * La última sale más corta —igual que en un texto de verdad, que no llega al
 * margen— y las del medio alternan de ancho, porque un bloque de rectángulos
 * idénticos no se lee como texto sino como una tabla.
 */
export function LineasEsqueleto({
  lineas = 3,
  className = '',
}: {
  lineas?: number
  className?: string
}) {
  /* Anchos que se repiten en ciclo. No son aleatorios a propósito: con
     `Math.random()` el esqueleto cambiaría de forma en cada render y el
     latido se vería tironear. */
  const anchos = ['w-full', 'w-[92%]', 'w-[97%]', 'w-[88%]']

  return (
    <span className={`flex flex-col gap-2 ${className}`}>
      {Array.from({ length: lineas }, (_, i) => (
        <Esqueleto
          key={i}
          className={`h-3.5 ${i === lineas - 1 ? 'w-1/2' : anchos[i % anchos.length]}`}
        />
      ))}
    </span>
  )
}

/**
 * El envoltorio del conjunto.
 *
 * Hace dos cosas y ninguna es visual: marca la región como ocupada
 * (`aria-busy`) y deja un único texto para lectores de pantalla, que es lo
 * que convierte un montón de rectángulos en «Cargando tus cursos…».
 *
 * `role="status"` y no `alert`: esto no interrumpe, se anuncia cuando haya un
 * hueco.
 */
export function ZonaEsqueleto({
  que = 'la información',
  className = '',
  children,
}: {
  /** Qué se está leyendo; completa la frase «Cargando …». */
  que?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div role="status" aria-busy className={className}>
      <span className="sr-only">Cargando {que}…</span>
      {children}
    </div>
  )
}
