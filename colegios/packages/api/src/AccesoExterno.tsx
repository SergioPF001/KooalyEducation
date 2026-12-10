import { useState } from 'react'

/**
 * Entrar con Google o con Apple.
 *
 * **Solo es el diseño.** El backend autentica con correo y contraseña —argón2
 * y JWT— y no tiene ningún proveedor de OAuth configurado, así que estos dos
 * botones no llevan a ninguna parte todavía. Se dejan puestos porque la
 * pantalla los contempla y porque cuando existan los proveedores lo único que
 * cambia es el `onClick`.
 *
 * Al pulsarlos avisan de que aún no están disponibles en lugar de no hacer
 * nada: un botón que se traga el clic en silencio deja a quien lo pulsa
 * pensando que el problema es suyo.
 */
export function AccesoExterno({ deshabilitado = false }: { deshabilitado?: boolean }) {
  const [aviso, setAviso] = useState(false)

  return (
    <div className="flex flex-col gap-2 pt-4">
      <Separador />

      {/* Se apagan mientras el formulario está enviando: dos accesos abiertos
          a la vez es una forma de acabar con dos sesiones a medias. */}
      <BotonExterno
        icono={<IconoGoogle />}
        deshabilitado={deshabilitado}
        onClick={() => setAviso(true)}
      >
        Continuar con Google
      </BotonExterno>

      <BotonExterno
        icono={<IconoApple />}
        deshabilitado={deshabilitado}
        onClick={() => setAviso(true)}
      >
        Continuar con Apple
      </BotonExterno>

      {aviso && (
        /* `role="status"` y no `alert`: es información, no un fallo, y así el
           lector de pantalla lo anuncia sin interrumpir. */
        <p role="status" className="pt-1 text-center text-xs leading-4 text-on-surface-variant">
          Todavía no está disponible. Entra con tu correo y contraseña.
        </p>
      )}
    </div>
  )
}

/** La línea con la «o» en medio que separa el formulario de los proveedores. */
function Separador() {
  return (
    <div className="flex items-center gap-2 py-2">
      <span aria-hidden className="h-px flex-1 bg-outline-variant" />
      <span className="text-sm font-semibold leading-5 text-on-surface">o</span>
      <span aria-hidden className="h-px flex-1 bg-outline-variant" />
    </div>
  )
}

function BotonExterno({
  icono,
  onClick,
  deshabilitado = false,
  children,
}: {
  icono: React.ReactNode
  onClick: () => void
  deshabilitado?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className="flex h-9 w-full items-center justify-center gap-2 rounded-[7px] border border-outline-variant bg-surface px-4 text-sm font-medium leading-5 text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
    >
      {icono}
      {children}
    </button>
  )
}

/**
 * La «G» de Google, con sus cuatro colores.
 *
 * Van fijos y no con `currentColor` porque son marca registrada: el azul, el
 * verde, el amarillo y el rojo son los que son en los dos temas.
 */
function IconoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="shrink-0">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  )
}

/**
 * La manzana de Apple.
 *
 * Con `currentColor` a propósito: es un logotipo de un solo trazo y su color
 * es el del texto, así que se pinta negro sobre el panel claro y blanco sobre
 * el oscuro sin tener que duplicarlo.
 */
function IconoApple() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="shrink-0 fill-current">
      <path d="M13.1 9.55c-.02-2.03 1.66-3.01 1.73-3.06-.94-1.38-2.4-1.57-2.93-1.59-1.25-.13-2.44.73-3.07.73-.63 0-1.61-.71-2.65-.69-1.36.02-2.62.79-3.32 2.01-1.41 2.45-.36 6.08 1.02 8.07.67.97 1.47 2.06 2.52 2.02 1.01-.04 1.4-.65 2.62-.65 1.22 0 1.57.65 2.64.63 1.09-.02 1.78-.99 2.45-1.97.77-1.13 1.09-2.22 1.11-2.28-.02-.01-2.13-.82-2.15-3.24ZM11.08 3.6c.55-.68.93-1.6.83-2.53-.8.03-1.78.54-2.35 1.2-.51.59-.96 1.54-.84 2.44.89.07 1.8-.45 2.36-1.11Z" />
    </svg>
  )
}
