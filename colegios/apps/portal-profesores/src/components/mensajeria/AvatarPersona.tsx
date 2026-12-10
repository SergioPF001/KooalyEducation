import { inicialesDe } from "../../data/mensajeria";
import { useUrlAvatar } from '@kooaly/api'

/**
 * Retrato de la mensajería: la foto si la hay y, si no, un disco teñido con
 * las iniciales. Es la misma pieza en la lista, en la cabecera, en el hilo y
 * en el redactor; solo cambia el tamaño.
 */
export default function AvatarPersona({
  nombre,
  avatar,
  clase = "bg-surface-container text-on-surface-variant",
  tam = 40,
  online,
}: {
  nombre: string;
  avatar?: string;
  /** Pastel de fondo con su tinte, para la variante de iniciales. */
  clase?: string;
  tam?: number;
  /** Punto verde en la esquina. Sin valor no se dibuja ninguno. */
  online?: boolean;
}) {
  const imagen = useUrlAvatar(avatar)
  return (
    <span
      className="relative inline-flex shrink-0"
      style={{ width: tam, height: tam }}
    >
      {imagen ? (
        <img
          src={imagen}
          alt=""
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <span
          style={{ fontSize: Math.max(10, Math.round(tam * 0.36)) }}
          className={`flex h-full w-full items-center justify-center rounded-full font-bold leading-none ${clase}`}
        >
          {inicialesDe(nombre)}
        </span>
      )}

      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface ${
            online ? "bg-tertiary" : "bg-outline-variant"
          }`}
        />
      )}
    </span>
  );
}
