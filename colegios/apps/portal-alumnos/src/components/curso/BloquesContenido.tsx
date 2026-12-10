import { Fragment } from "react";
import { ExternalLink, ImageIcon, Video as VideoIcon } from "lucide-react";
import { useArchivoLocal, VistaPreviaArchivo } from "@kooaly/api";
import type { BloqueContenido } from "../../data/curso-detalle";

/**
 * Pinta un bloque del cuerpo de una lección o de la consigna de una entrega.
 * Lo comparten el lector de lección y el de pre-entrega, que usan el mismo
 * modelo de contenido.
 *
 * Cada bloque se pinta donde el docente lo puso. Un archivo intercalado entre
 * dos párrafos se abre ahí mismo: es la lectura que compuso quien armó la
 * clase, y sacarlo al final la desordena.
 */
export function Bloque({ bloque }: { bloque: BloqueContenido }) {
  switch (bloque.tipo) {
    case "subtitulo":
      return (
        <h3 className="text-[18px] font-semibold leading-[22.5px] text-on-surface">
          {bloque.texto}
        </h3>
      );

    case "lista":
      return (
        <ul className="flex flex-col gap-2 pl-5">
          {bloque.items.map((item, i) => (
            <li
              key={i}
              className="list-disc text-sm font-normal leading-[22.75px] text-on-surface"
            >
              <Negritas texto={item} />
            </li>
          ))}
        </ul>
      );

    case "imagen":
      return <Imagen bloque={bloque} />;

    case "archivo":
      return <VistaPreviaArchivo archivo={bloque} alto="h-[min(76vh,860px)]" />;

    case "enlace":
      return (
        <a
          href={bloque.url}
          target="_blank"
          rel="noreferrer"
          className="group inline-flex w-fit max-w-full items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ExternalLink
            size={16}
            strokeWidth={1.75}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="min-w-0 truncate text-sm font-medium text-primary">
            {bloque.titulo}
          </span>
        </a>
      );

    case "video":
      return (
        <a
          href={bloque.url}
          target="_blank"
          rel="noreferrer"
          className="group inline-flex w-fit max-w-full items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          <VideoIcon
            size={16}
            strokeWidth={1.75}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="min-w-0 truncate text-sm font-medium text-primary">
            {bloque.titulo}
          </span>
        </a>
      );

    default:
      /* Con `html`, el texto ya es el HTML saneado que escribió el editor
         del docente; sin esa marca es texto de antes, con enlaces y negrita
         detectados a mano por `Negritas`. */
      if (bloque.html) {
        return (
          <div
            className="text-sm font-normal leading-[22.75px] text-on-surface [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: bloque.texto }}
          />
        );
      }
      return (
        <p className="text-sm font-normal leading-[22.75px] text-on-surface">
          <Negritas texto={bloque.texto} />
        </p>
      );
  }
}

/**
 * Una imagen de la lección.
 *
 * Los bytes se piden a la API con la sesión puesta —el almacén no sirve nada
 * de forma anónima—, así que se pinta desde un `blob:`. Sin archivo queda el
 * recuadro con el texto alternativo: es lo que pasa si la imagen se borró
 * después de enlazarla, y avisa en vez de dejar un hueco mudo.
 */
function Imagen({
  bloque,
}: {
  bloque: Extract<BloqueContenido, { tipo: "imagen" }>;
}) {
  const url = useArchivoLocal(bloque.archivoId ?? null);

  if (!url) {
    return (
      <div className="flex h-[280px] w-full items-center justify-center rounded-[20px] border border-outline-variant bg-surface-container-low">
        <span className="flex flex-col items-center gap-2 px-6 text-center">
          <ImageIcon
            size={28}
            strokeWidth={1.5}
            className="text-on-surface-variant"
          />
          <span className="text-xs font-medium text-on-surface-variant">
            {bloque.alt}
          </span>
        </span>
      </div>
    );
  }

  return (
    <figure className="flex flex-col gap-2">
      <img
        src={url}
        alt={bloque.alt}
        className="w-full rounded-[20px] border border-outline-variant bg-surface-container-low object-contain"
      />
      {bloque.pie && (
        <figcaption className="text-xs font-normal leading-4 text-on-surface-variant">
          {bloque.pie}
        </figcaption>
      )}
    </figure>
  );
}

/*
 * Detecta direcciones dentro del texto, con protocolo o sin él.
 *
 * Son dos expresiones y no una con bandera global reutilizada: `test` sobre
 * una global avanza `lastIndex`, así que habría que ponerlo a cero a mano
 * después de cada llamada, y basta olvidar un reinicio para que empiece a
 * saltarse coincidencias de forma intermitente.
 */
const URL_PARTIR = /((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"])/gi;
const ES_URL = /^(?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]$/i;

/**
 * Pinta el texto de una lección: en negrita lo marcado con `**` y como enlace
 * lo que sea una dirección.
 *
 * Los enlaces se reconocen acá y no son un bloque aparte porque el docente los
 * escribe dentro del contenido, que es un solo campo: lo que teclea es lo que
 * el alumno lee, con las direcciones ya pulsables.
 */
export function Negritas({ texto }: { texto: string }) {
  const partes = texto.split("**");

  return (
    <>
      {partes.map((parte, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-bold">
            <ConEnlaces texto={parte} />
          </strong>
        ) : (
          <ConEnlaces key={i} texto={parte} />
        ),
      )}
    </>
  );
}

function ConEnlaces({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(URL_PARTIR).map((parte, i) => {
        if (!ES_URL.test(parte)) return <Fragment key={i}>{parte}</Fragment>;

        /* Sin protocolo el navegador lo tomaría por una ruta del propio
           portal, así que se lo ponemos. */
        const href = parte.startsWith("http") ? parte : `https://${parte}`;
        return (
          <a
            key={i}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-semibold text-primary underline underline-offset-2 hover:opacity-80"
          >
            {parte}
          </a>
        );
      })}
    </>
  );
}
