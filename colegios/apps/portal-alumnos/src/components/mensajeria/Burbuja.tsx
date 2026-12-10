import {
  formatoDe,
  AdjuntoPrevisualizable,
  ImagenesDelMensaje,
  TARJETA,
} from "@kooaly/api";
import AvatarPersona from "./AvatarPersona";
import Resaltado from "./Resaltado";
import {
  persona,
  type Adjunto,
  type Mensaje,
  type Persona,
} from "../../data/mensajeria";

/**
 * Un mensaje del hilo. Lo propio va a la derecha, en burbuja llena de color;
 * lo ajeno a la izquierda, en blanco y sin contorno —lo despega la sombra,
 * igual que a las tarjetas del temario—. Lleva texto, adjuntos o las dos
 * cosas, que es lo que se puede enviar.
 */
export default function Burbuja({
  mensaje,
  gente,
  miAvatar,
  resaltar,
}: {
  mensaje: Mensaje;
  /** Participantes del hilo abierto; de ahí sale quién escribió. */
  gente: Persona[];
  miAvatar?: string;
  /** Lo que se está buscando en el hilo, para marcarlo en el texto. */
  resaltar?: string;
}) {
  const mio = mensaje.autorId === "yo";
  /* La gente del hilo llega por props: quién participa depende de la
     conversación abierta, y un módulo con el directorio entero no puede
     saberlo. */
  const quien = mio ? undefined : persona(gente, mensaje.autorId);
  const nombre = mio ? "Tú" : (quien?.nombre ?? "Alguien");
  const imagenes: Adjunto[] = [];
  const documentos: Adjunto[] = [];
  for (const a of mensaje.adjuntos ?? []) {
    (formatoDe(a.nombre) === "imagen" ? imagenes : documentos).push(a);
  }

  return (
    <div className={`flex w-full gap-3 ${mio ? "flex-row-reverse" : ""}`}>
      <AvatarPersona
        nombre={nombre}
        avatar={mio ? miAvatar : quien?.avatar}
        clase={quien?.clase}
        tam={36}
      />

      <div
        className={`flex min-w-0 max-w-[520px] flex-col gap-1.5 ${mio ? "items-end" : "items-start"}`}
      >
        {/* Quién y cuándo */}
        <div
          className={`flex items-center gap-2 ${mio ? "flex-row-reverse" : ""}`}
        >
          <span className="text-sm font-bold leading-5 text-on-surface">
            {nombre}
          </span>
          <span className="text-xs font-normal leading-4 text-on-surface-variant">
            {mensaje.hora}
          </span>
        </div>

        {mensaje.texto && (
          <p
            className={`whitespace-pre-line px-3.5 py-2.5 text-sm leading-[22px] ${
              mio
                ? "rounded-[8px] rounded-br-sm bg-action text-on-action"
                : `rounded-[8px] rounded-bl-sm ${TARJETA} text-on-surface`
            }`}
          >
            <Resaltado texto={mensaje.texto} termino={resaltar} />
          </p>
        )}

        <ImagenesDelMensaje
          imagenes={imagenes.map((a) => ({ id: a.id, nombre: a.nombre }))}
          className={TARJETA}
        />
        {documentos.map((a) => (
          <AdjuntoPrevisualizable key={a.id} archivo={a} />
        ))}
      </div>
    </div>
  );
}
