/**
 * Puesta al día de un trozo de pantalla.
 *
 * Cuando otro portal cambia algo —el docente guarda una nota, administración
 * registra un pago—, el canal en vivo avisa y las consultas afectadas vuelven
 * a pedir su dato. Lo que se ve mientras tanto es lo que decide esto.
 *
 * ── El problema que resuelve ────────────────────────────────
 *
 * Antes toda espera era la misma: `cargando` se ponía en true tanto en la
 * primera carga como en la puesta al día, así que un número que cambiaba
 * vaciaba la pantalla entera y la volvía a pintar. De ahí el parpadeo de
 * «página recargada» que no tenía nada que ver con lo que había cambiado.
 *
 * `useConsulta` ya separa los dos casos —`cargando` contra `refrescando`—.
 * Acá va la otra mitad: enseñar el esqueleto **solo en el bloque que se está
 * releyendo**, y solo si de verdad hay una espera.
 *
 * ── Por qué no se enseña enseguida ──────────────────────────
 *
 * Una recarga suele tardar menos que un pestañeo. Cambiar el contenido por
 * gris y devolverlo cien milisegundos después es exactamente el parpadeo que
 * se quería quitar, solo que más pequeño. Así que el esqueleto espera
 * `RETRASO_MS` antes de aparecer: si la respuesta llega antes —el caso
 * normal—, no aparece nunca y el dato se actualiza en su sitio, sin ruido.
 *
 * Y si aparece, se queda `MINIMO_MS`. Un esqueleto de dos cuadros es el
 * tirón que se estaba evitando.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Cuánto se aguanta el dato viejo antes de admitir que esto va a tardar. */
const RETRASO_MS = 200

/** Y cuánto dura el esqueleto una vez puesto, para que no dé un tirón. */
const MINIMO_MS = 450

export interface RitmoRefresco {
  /** Espera antes de enseñar el esqueleto. */
  retraso?: number
  /** Lo mínimo que se queda una vez enseñado. */
  minimo?: number
}

/**
 * Si toca enseñar el esqueleto de una recarga.
 *
 * `refrescando` sale de `useConsulta`; lo que devuelve esto es lo que hay que
 * mirar para pintar, porque incluye el retraso y el mínimo.
 *
 * Se usa suelto cuando el bloque no se sustituye entero —una celda de una
 * tabla, un número dentro de una tarjeta—; cuando sí, va `ZonaRefresco`.
 */
export function useRefrescoVisible(
  refrescando: boolean,
  { retraso = RETRASO_MS, minimo = MINIMO_MS }: RitmoRefresco = {},
): boolean {
  const [visible, setVisible] = useState(false)
  const puestoEn = useRef(0)

  useEffect(() => {
    if (refrescando) {
      if (visible) return
      const temporizador = setTimeout(() => {
        puestoEn.current = Date.now()
        setVisible(true)
      }, retraso)
      /* Si la respuesta llega dentro de la ventana, esta limpieza corre antes
         de que el esqueleto llegue a existir: ahí está el «sin parpadeo». */
      return () => clearTimeout(temporizador)
    }

    if (!visible) return
    const falta = Math.max(0, minimo - (Date.now() - puestoEn.current))
    const temporizador = setTimeout(() => setVisible(false), falta)
    return () => clearTimeout(temporizador)
  }, [refrescando, visible, retraso, minimo])

  return visible
}

/**
 * Cambia un bloque por su esqueleto mientras se relee, y solo ese bloque.
 *
 * `esqueleto` es el que ya usa ese mismo bloque en la primera carga: el
 * objetivo es que el hueco tenga la forma de lo que va a volver, así que
 * reaprovechar el de la pantalla es también lo que garantiza que no se
 * desfasen.
 *
 *     <ZonaRefresco refrescando={refrescando} esqueleto={<NotasEsqueleto />}>
 *       <TablaDeNotas … />
 *     </ZonaRefresco>
 */
export function ZonaRefresco({
  refrescando,
  esqueleto,
  children,
  retraso,
  minimo,
}: {
  refrescando: boolean
  esqueleto: ReactNode
  children: ReactNode
} & RitmoRefresco) {
  const visible = useRefrescoVisible(refrescando, { retraso, minimo })
  return <>{visible ? esqueleto : children}</>
}
