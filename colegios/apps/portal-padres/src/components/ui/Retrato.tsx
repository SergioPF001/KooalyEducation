import { useState } from 'react'
import { useUrlAvatar } from '@kooaly/api'
import { inicialesDe } from './iniciales'

/**
 * Retrato de la mensajería: la foto si la hay y, si no, un disco con las
 * iniciales.
 *
 * Las fotos de perfil son privadas: su ruta `/archivos/...` no puede ponerse
 * directamente como `src`, porque el navegador no le adjunta la sesión que la
 * API usa para autorizarla. `useUrlAvatar` la baja autenticada y produce una
 * URL temporal segura. Si no existe o falla, se conservan las iniciales.
 */
export default function Retrato({
  nombre,
  avatar,
  tam = 40,
  clase = "",
}: {
  nombre: string;
  avatar?: string | null;
  tam?: number;
  /** Clases del contorno: el anillo de «en línea», por ejemplo. */
  clase?: string;
}) {
  const foto = useUrlAvatar(avatar)
  /* Una foto nueva merece otro intento automáticamente: el valor que falló
     queda asociado a su URL, en vez de mantener un booleano global. */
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
    );
  }

  return (
    <span
      aria-hidden
      style={{
        width: tam,
        height: tam,
        fontSize: Math.max(10, Math.round(tam * 0.36)),
      }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-surface-container font-bold leading-none text-on-surface-variant ${clase}`}
    >
      {inicialesDe(nombre)}
    </span>
  );
}
