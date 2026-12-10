import { Fragment } from "react";

const URL_PARTIR = /((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"])/gi;
const ES_URL = /^(?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]$/i;

/** Texto plano con enlaces navegables y una vista previa para videos de YouTube. */
export function TextoConEnlaces({ texto, className = "" }: { texto: string; className?: string }) {
  const partes = texto.split(URL_PARTIR);
  const videos = Array.from(new Set(
    partes
      .filter((parte) => ES_URL.test(parte))
      .map((parte) => idDeYoutube(parte.startsWith("http") ? parte : `https://${parte}`))
      .filter((id): id is string => Boolean(id)),
  ));

  return (
    <div className={className}>
      <div className="whitespace-pre-wrap">
        {partes.map((parte, indice) => {
          if (!ES_URL.test(parte)) return <Fragment key={indice}>{parte}</Fragment>;
          const href = parte.startsWith("http") ? parte : `https://${parte}`;
          return (
            <a key={indice} href={href} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-primary underline underline-offset-2 hover:opacity-80">
              {parte}
            </a>
          );
        })}
      </div>

      {videos.map((id) => (
        <div key={id} className="mt-3 aspect-video w-full max-w-[640px] overflow-hidden rounded-xl border border-outline-variant bg-black shadow-sm">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            title="Vista previa del video de YouTube"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="h-full w-full"
          />
        </div>
      ))}
    </div>
  );
}

function idDeYoutube(valor: string): string | null {
  try {
    const url = new URL(valor);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else if (/^\/(embed|shorts)\//.test(url.pathname)) id = url.pathname.split("/")[2] ?? null;
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
