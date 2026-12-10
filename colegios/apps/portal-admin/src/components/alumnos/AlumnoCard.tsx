import type { Alumno } from '../../data/alumnos'
import { ControlesTarjeta } from '../ui/explorador'
import AvatarPersona from '../ui/AvatarPersona'

type Props = {
  alumno: Alumno
  elegido: boolean
  favorito: boolean
  onElegir: () => void
  onFavorito: () => void
  /** Sin ella no hay menú de opciones: todavía no hay una ficha del alumno a la que enlazar. */
  onQuitar?: () => void
  quitarTexto?: string
  /** Si se pasa, todo el cuerpo de la tarjeta dispara esta acción. */
  onClick?: () => void
  /** La tarjeta cuyo perfil se está viendo al costado. */
  abierta?: boolean
}

/**
 * Tarjeta de alumno: controles arriba y, centrado en el alto sobrante, el
 * avatar con sus iniciales, el nombre y el apoderado.
 */
export default function AlumnoCard({
  alumno,
  elegido,
  favorito,
  onElegir,
  onFavorito,
  onQuitar,
  quitarTexto,
  onClick,
  abierta = false,
}: Props) {
  const cuerpo = (
    <>
      <AvatarPersona
        nombre={alumno.nombre}
        avatarUrl={alumno.avatarUrl}
        tam={48}
        clase="shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
      />

      <span
        className="mt-3 block w-full truncate text-center text-[13px] font-semibold leading-4 text-on-surface"
        title={alumno.nombre}
      >
        {alumno.nombre}
      </span>
      <span
        className="mt-1 block w-full truncate text-center text-[11px] font-medium text-on-surface-variant"
        title={alumno.apoderado}
      >
        {alumno.apoderado}
      </span>
    </>
  )

  return (
    <article
      className={`tarjeta-realce flex h-[190px] flex-col items-center rounded-[14px] p-3 bg-surface shadow-sm dark:bg-surface-container-low dark:shadow-none ${
        abierta
          ? 'outline-2 outline-offset-0 outline-primary ring-4 ring-brand-a20'
          : elegido
            ? 'outline-2 outline-offset-0 outline-primary'
            : ''
      }`}
    >
      <ControlesTarjeta
        etiqueta={alumno.nombre}
        elegido={elegido}
        favorito={favorito}
        onElegir={onElegir}
        onFavorito={onFavorito}
        onEliminar={onQuitar}
        eliminarTexto={quitarTexto}
      />

      {/* Bloque centrado en el alto sobrante de la tarjeta */}
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-pressed={elegido}
          className="flex min-h-0 w-full flex-1 flex-col items-center justify-center outline-none"
        >
          {cuerpo}
        </button>
      ) : (
        <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">
          {cuerpo}
        </div>
      )}
    </article>
  )
}
