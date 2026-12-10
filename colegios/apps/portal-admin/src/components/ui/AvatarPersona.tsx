import { useState } from 'react'
import { useUrlAvatar } from '@kooaly/api'
import { degradados, iniciales, semillaTexto } from './explorador-utils'

/**
 * Avatar reutilizable del panel administrativo.
 *
 * Las rutas de avatar son privadas, por eso se descargan como blob con la
 * sesión vigente antes de usarlas. Las iniciales conservan el color estable
 * de siempre cuando la persona todavía no subió una foto o esta no existe.
 */
export default function AvatarPersona({
  nombre,
  avatarUrl,
  tam = 32,
  clase = '',
}: {
  nombre: string
  avatarUrl?: string | null
  tam?: number
  clase?: string
}) {
  const foto = useUrlAvatar(avatarUrl)
  const [fotoFallida, setFotoFallida] = useState<string | null>(null)

  if (foto && foto !== fotoFallida) {
    return (
      <img
        src={foto}
        alt=""
        onError={() => setFotoFallida(foto)}
        style={{ width: tam, height: tam }}
        className={`shrink-0 rounded-full object-cover ${clase}`}
      />
    )
  }

  return (
    <span
      aria-hidden
      style={{ width: tam, height: tam, fontSize: Math.max(9, Math.round(tam * 0.36)) }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold leading-none text-white ${
        degradados[semillaTexto(nombre) % degradados.length]
      } ${clase}`}
    >
      {iniciales(nombre)}
    </span>
  )
}
