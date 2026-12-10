import { useState } from "react";

/**
 * El instante en que se montó el componente.
 *
 * Llamar a `Date.now()` o `new Date()` en pleno render no es puro: dos renders
 * seguidos dan valores distintos sin que haya cambiado nada, y el compilador
 * de React no puede memoizar alrededor de eso. Capturado una vez, la pantalla
 * es estable —el porcentaje de avance del año no baila entre renders— y sigue
 * siendo correcto: nadie deja una pestaña abierta tanto como para que importe.
 *
 * Cuando sí importe —un reloj, una cuenta atrás—, lo que hace falta es un
 * efecto con temporizador, no esto.
 */
export function useAhora(): Date {
  const [ahora] = useState(() => new Date());
  return ahora;
}
