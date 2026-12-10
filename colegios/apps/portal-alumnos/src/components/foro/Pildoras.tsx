import { Link } from "react-router-dom";
import { ArrowBigUp, MessageCircle } from "lucide-react";

/** Marco común de las dos píldoras: cápsula de 28px con borde de 1px. */
const CAPSULA =
  "flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3 text-[13px] font-semibold leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary";

/**
 * Voto del post o de una respuesta. Marcado toma el color de acento; sin
 * marcar queda apagado, que es como se ve el resto de la fila.
 */
export function PildoraVoto({
  votos,
  votado,
  onClick,
}: {
  votos: number;
  votado: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={votado}
      aria-label={votado ? "Quitar mi voto" : "Votar"}
      className={`${CAPSULA} ${
        votado
          ? "border-primary bg-primary-container text-primary"
          : "text-on-surface-variant opacity-70 hover:opacity-100"
      }`}
    >
      <ArrowBigUp size={16} strokeWidth={1.75} className="shrink-0" />
      {votos}
    </button>
  );
}

/** Cantidad de respuestas; lleva al detalle del post. */
export function PildoraRespuestas({
  cantidad,
  to,
}: {
  cantidad: number;
  to: string;
}) {
  return (
    <Link
      to={to}
      aria-label={`${cantidad} respuestas`}
      className={`${CAPSULA} text-on-surface-variant hover:bg-surface-container`}
    >
      <MessageCircle size={16} strokeWidth={1.75} className="shrink-0" />
      {cantidad}
    </Link>
  );
}
