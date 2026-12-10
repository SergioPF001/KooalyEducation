/**
 * Retrato de la mensajería supervisada.
 *
 * Gemelo del `AvatarPersona` de los portales: la foto si la hay y, si no, un
 * disco con las iniciales. Es la misma pieza en la lista, en la cabecera y en
 * el hilo; lo único que cambia entre los tres es el tamaño.
 *
 * Vive acá y no en `@kooaly/api` porque el panel no tiene el mismo catálogo
 * de tintes que los portales —sus retratos salen de `explorador-utils`, que
 * es lo que ya usan Cuentas y Reportes—, y unificar los dos catálogos es un
 * cambio de diseño mucho más grande que esta pantalla.
 */
import { degradados, iniciales, semillaTexto } from '../ui/explorador-utils'
import { useUrlAvatar } from '@kooaly/api'

export default function AvatarChat({
  nombre,
  avatar,
  tam = 40,
}: {
  nombre: string
  avatar?: string | null
  tam?: number
}) {
  const imagen = useUrlAvatar(avatar)
  return (
    <span className="relative inline-flex shrink-0" style={{ width: tam, height: tam }}>
      {imagen ? (
        <img src={imagen} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          style={{ fontSize: Math.max(10, Math.round(tam * 0.36)) }}
          /* El tinte sale del nombre y no de la posición en la lista: así un
             chat no cambia de color al filtrar o al llegar uno nuevo. */
          className={`flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br font-bold leading-none text-white ${
            degradados[semillaTexto(nombre) % degradados.length]
          }`}
        >
          {iniciales(nombre)}
        </span>
      )}
    </span>
  )
}
