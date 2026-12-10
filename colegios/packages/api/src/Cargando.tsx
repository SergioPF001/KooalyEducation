import { useEffect, useState } from 'react'

/**
 * Las piezas de «esto está en marcha»: el girador y el velo del acceso.
 *
 * Van juntas en un archivo porque son la misma familia y se usaban sueltas:
 * el mismo anillo giratorio estaba escrito tres veces con tres medidas y tres
 * grosores, y al cambiar el color de acento había que acordarse de los tres.
 *
 * Distinto del esqueleto, que ocupa el sitio de lo que va a llegar. El
 * girador no promete forma: se usa cuando lo que falta no es una lista ni una
 * tabla sino un paso —entrar, comprobar la sesión, guardar—, donde no hay
 * nada que dibujar todavía.
 */

/** Medidas del anillo. El grosor sube con el diámetro para que el trazo case. */
const TAMANOS = {
  chico: 'h-4 w-4 border-2',
  medio: 'h-6 w-6 border-2',
  grande: 'h-9 w-9 border-[3px]',
} as const

export type TamanoGirador = keyof typeof TAMANOS

/**
 * Anillo giratorio.
 *
 * `aria-hidden` porque no dice nada por sí solo: lo que hay que anunciar es a
 * qué se está esperando, y de eso se encarga el texto que lo acompaña. Un
 * girador con `aria-label="Cargando"` suelto en la pantalla obliga a quien no
 * ve a adivinar qué carga.
 *
 * Se detiene con `prefers-reduced-motion`: queda como un anillo partido, que
 * sigue leyéndose como «trabajando» sin marear a quien pidió menos
 * movimiento.
 */
export function Girador({
  tamano = 'chico',
  className = '',
}: {
  tamano?: TamanoGirador
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full border-outline-variant border-t-action motion-reduce:animate-none ${TAMANOS[tamano]} ${className}`}
    />
  )
}

/**
 * Pantalla entera esperando: el girador centrado sobre el lienzo.
 *
 * Es lo que se ve mientras se comprueba si la cookie de refresco sigue viva,
 * antes de saber si hay sesión. No lleva texto porque dura un parpadeo en el
 * caso normal; el mensaje aparece si la espera se alarga.
 */
export function PantallaCargando({ que = 'Cargando' }: { que?: string }) {
  const largo = useEsperaLarga(4000)

  return (
    <div
      role="status"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6"
    >
      <Girador tamano="grande" />
      <span className="sr-only">{que}…</span>
      {largo && (
        <p className="max-w-xs text-center text-sm font-normal leading-5 text-on-surface-variant">
          Está tardando más de lo normal. Seguimos intentándolo.
        </p>
      )}
    </div>
  )
}

/**
 * ¿La espera ya se hizo larga?
 *
 * Devuelve `false` y pasa a `true` pasados `ms`. Sirve para no soltar el aviso
 * de «esto tarda» en el caso corriente, donde la petición vuelve en medio
 * segundo y el mensaje solo asustaría.
 *
 * El temporizador se limpia al desmontar, así que un acceso que sale rápido
 * no deja nada corriendo.
 */
export function useEsperaLarga(ms: number): boolean {
  const [largo, setLargo] = useState(false)

  useEffect(() => {
    setLargo(false)
    const id = setTimeout(() => setLargo(true), ms)
    return () => clearTimeout(id)
  }, [ms])

  return largo
}

/**
 * Velo del acceso: cubre la pantalla de login mientras se entra al portal.
 *
 * Cubre el hueco que quedaba entre que el servidor acepta las credenciales y
 * que el portal termina de pintar. En ese tramo —que incluye ir a buscar el
 * alcance del usuario y, si la cuenta es de otro portal, cargar otra
 * aplicación entera— la pantalla se quedaba con el formulario puesto y el
 * botón en «Entrando…», y quien lo veía volvía a pulsarlo.
 *
 * Con muchas personas entrando a la vez ese tramo se alarga: el servidor
 * verifica cada contraseña con Argon2, que consume CPU a propósito, y las
 * peticiones hacen cola. De ahí el aviso a los ocho segundos: no promete
 * nada, pero dice lo único accionable —que no hay que recargar ni volver a
 * pulsar—.
 *
 * `aria-live="assertive"` y no `polite`: es el final de una acción que la
 * persona acaba de pedir, y la espera hasta el siguiente hueco dejaría a
 * quien usa lector sin saber si el botón hizo algo.
 */
export function VeloDeAcceso({ nombre }: { nombre?: string }) {
  const largo = useEsperaLarga(8000)

  return (
    <div
      role="status"
      aria-live="assertive"
      /* Sobre el formulario y sobre el panel de marca, con el fondo de la
         página semitransparente: se sigue viendo dónde estaba uno, pero nada
         de debajo se puede pulsar. */
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-background/85 px-6 backdrop-blur-sm"
    >
      <Girador tamano="grande" />

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-base font-semibold leading-6 text-on-surface">
          {nombre ? `Hola, ${nombre}` : 'Entrando'}
        </p>
        <p className="max-w-sm text-sm font-normal leading-5 text-on-surface-variant">
          {largo
            ? 'Está tardando más de lo normal. No recargues la página: seguimos entrando.'
            : 'Estamos preparando tu portal…'}
        </p>
      </div>
    </div>
  )
}
