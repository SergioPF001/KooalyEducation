/**
 * Las superficies del sistema: cómo se despega una tarjeta de lo que tiene
 * debajo.
 *
 * ── La regla ────────────────────────────────────────────────
 *
 * Una tarjeta suelta sobre el lienzo **no lleva contorno**. Lo que la separa
 * es la sombra en claro y el relleno en oscuro, y no una línea: un borde
 * dibuja una caja, una sombra dibuja algo que está encima. La diferencia se
 * nota cuando hay varias seguidas —una columna de tarjetas con borde se lee
 * como una tabla; con sombra, como una pila de fichas—.
 *
 * El contorno se reserva para lo que de verdad es un marco: separadores,
 * campos de formulario y las cajas que agrupan a otras.
 *
 * ── Por qué dos tratamientos y no uno ───────────────────────
 *
 * Contra el negro del tema oscuro una sombra no existe: no hay luz que
 * bloquear, así que `shadow-sm` sobre `#000` es exactamente nada. Ahí el
 * relieve lo da el relleno, un paso más claro que el contenedor, y por eso
 * cada clase apaga la sombra en oscuro en vez de dejarla puesta «por si
 * acaso».
 *
 * Los pasos están pensados para el par que se repite en los portales: la
 * tarjeta vive sobre `surface` o sobre `surface-container-low(est)`, que en
 * oscuro son el mismo `#0b0c0e`, así que `surface-container-low` la levanta
 * en los dos sitios sin tener que saber dónde la pusieron.
 *
 * ── Dónde vive esto ─────────────────────────────────────────
 *
 * Acá y no en cada portal porque son cuatro aplicaciones que tienen que
 * verse como una. Los cuatro `index.css` ya escanean este paquete
 * (`@source "../../../packages/api/src"`), así que Tailwind genera estas
 * clases aunque solo se nombren desde aquí.
 */

/**
 * Tarjeta suelta: la base de todo lo demás.
 *
 * No incluye el radio a propósito —una fila de chat y un módulo del temario
 * no lo llevan igual— así que quien la use pone el suyo: `rounded-xl` para
 * las filas, `rounded-2xl` para los bloques grandes.
 */
export const TARJETA =
  'bg-surface shadow-sm transition-[box-shadow,background-color] duration-200 dark:bg-surface-container-low dark:shadow-none'

/**
 * La misma tarjeta cuando se puede pulsar.
 *
 * Al pasar el ratón la sombra se abre —como si se levantara— y en oscuro,
 * donde no hay sombra que abrir, sube un paso más el relleno.
 */
export const TARJETA_PULSABLE = `${TARJETA} hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.18),0_2px_6px_-2px_rgba(0,0,0,0.10)] dark:hover:bg-surface-container`

/**
 * La tarjeta elegida.
 *
 * Mismo halo de acento que marca el módulo desplegado en el temario: un
 * contorno de un píxel hecho con `box-shadow` —no con `border`, que movería
 * el contenido un píxel al seleccionar— sobre el relleno de marca.
 */
export const TARJETA_ELEGIDA =
  'bg-primary-container shadow-[0_1px_2px_rgba(15,23,42,0.05),0_6px_18px_var(--color-brand-a10),0_0_0_1px_var(--color-brand-a30)] transition-[box-shadow,background-color] duration-200'
