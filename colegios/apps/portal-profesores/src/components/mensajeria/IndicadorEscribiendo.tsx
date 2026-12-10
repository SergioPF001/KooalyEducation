import AvatarPersona from "./AvatarPersona";
import type { Persona } from "../../data/mensajeria";

/**
 * «Fulano está escribiendo…» con los tres puntos en cadena. Va como último
 * elemento del hilo —no flotando sobre el redactor—, así que al subir con el
 * scroll se va de la vista igual que un mensaje más.
 */
export default function IndicadorEscribiendo({
  nombres,
  gente,
}: {
  nombres: string[];
  gente: Persona[];
}) {
  if (nombres.length === 0) return null;

  /* `escribiendo` guarda nombres, no ids: la foto se busca entre la gente del
     hilo, que es la única que puede estar escribiendo en él. */
  const quien = gente.find((p) => p.nombre === nombres[0]);
  const rotulo =
    nombres.length === 1
      ? `${nombres[0].split(" ")[0]} está escribiendo`
      : "Varios están escribiendo";

  return (
    <div className="flex items-center gap-2.5">
      <AvatarPersona
        nombre={quien?.nombre ?? nombres[0]}
        avatar={quien?.avatar}
        clase={quien?.clase}
        tam={28}
      />

      <span className="text-[13px] font-normal leading-5 text-on-surface-variant">
        {rotulo}
      </span>

      <span className="puntos-escribiendo flex items-center gap-1" aria-hidden>
        <span className="h-1.5 w-1.5 rounded-full bg-on-surface-variant" />
        <span className="h-1.5 w-1.5 rounded-full bg-on-surface-variant" />
        <span className="h-1.5 w-1.5 rounded-full bg-on-surface-variant" />
      </span>
    </div>
  );
}
