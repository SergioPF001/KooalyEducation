import type { ReactNode } from "react";
import { ImageIcon } from "lucide-react";
import { useArchivoLocal } from "@kooaly/api";

/* ────────────────────────────────────────────────────────────
   Lectura del cuerpo de un post o una respuesta: el Markdown
   que escribe `EditorForo`, nada más. Negrita, cursiva, código,
   enlaces, listas, bloques de código e imágenes del almacén.

   Se arma con elementos de React y no con `innerHTML`: el texto
   lo escribe cualquier alumno, así que nunca llega a ser HTML.
   Los enlaces solo aceptan http, https y mailto.
   ──────────────────────────────────────────────────────────── */

/* Va en línea y no como clase: el `* { font-family }` global de index.css no
   está en ninguna capa y le gana a cualquier utilidad de Tailwind. */
const MONO = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" };

const VALLA =/^\s*```/;
const VINETA = /^\s*[-*]\s+/;
const NUMERO = /^\s*\d+[.)]\s+/;

export default function CuerpoForo({
  texto,
  className = "",
}: {
  texto: string;
  /** Tamaño y color del texto; cambia entre el tema y sus respuestas. */
  className?: string;
}) {
  return <div className={`flex flex-col gap-2 break-words ${className}`}>{bloques(texto)}</div>;
}

function bloques(texto: string): ReactNode[] {
  const renglones = texto.replace(/\r\n?/g, "\n").split("\n");
  const salida: ReactNode[] = [];
  let i = 0;

  while (i < renglones.length) {
    const renglon = renglones[i];

    if (VALLA.test(renglon)) {
      const codigo: string[] = [];
      i++;
      while (i < renglones.length && !VALLA.test(renglones[i])) codigo.push(renglones[i++]);
      i++; // la valla de cierre; si falta, el bloque llega hasta el final
      salida.push(
        <pre
          key={salida.length}
          className="overflow-x-auto rounded-lg bg-surface-container px-3.5 py-2.5 text-[13px] leading-5 text-on-surface"
        >
          <code style={MONO}>{codigo.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const marca = VINETA.test(renglon) ? VINETA : NUMERO.test(renglon) ? NUMERO : null;
    if (marca) {
      const items: string[] = [];
      while (i < renglones.length && marca.test(renglones[i])) {
        items.push(renglones[i++].replace(marca, ""));
      }
      const Lista = marca === VINETA ? "ul" : "ol";
      salida.push(
        <Lista
          key={salida.length}
          className={`flex flex-col gap-0.5 pl-5 ${marca === VINETA ? "list-disc" : "list-decimal"}`}
        >
          {items.map((item, n) => (
            <li key={n}>{enLinea(item)}</li>
          ))}
        </Lista>,
      );
      continue;
    }

    if (!renglon.trim()) {
      i++;
      continue;
    }

    // Párrafo: renglones seguidos hasta un blanco, una lista o un bloque.
    const parrafo: string[] = [];
    while (
      i < renglones.length &&
      renglones[i].trim() &&
      !VALLA.test(renglones[i]) &&
      !VINETA.test(renglones[i]) &&
      !NUMERO.test(renglones[i])
    ) {
      parrafo.push(renglones[i++]);
    }
    salida.push(
      <p key={salida.length}>
        {parrafo.map((r, n) => (
          <span key={n}>
            {n > 0 && <br />}
            {enLinea(r)}
          </span>
        ))}
      </p>,
    );
  }

  return salida;
}

/*
 * Una sola pasada por el renglón con todas las marcas en alternancia: la que
 * empieza antes gana. Dentro de negrita, cursiva y el texto de un enlace se
 * vuelve a pasar; dentro del código, no.
 *
 * La última alternativa es el escape: `\*` es un asterisco escrito, no una
 * marca. El editor escapa así todo lo que el alumno teclea tal cual.
 */
const MARCAS =
  /`([^`\n]+)`|!\[((?:\\.|[^\]\\\n])*)\]\(archivo:([0-9a-f-]{36})\)|\[((?:\\.|[^\]\\\n])+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([^\n]+?)\*\*|(?<![\w*\\])\*((?:\\.|[^*\\\n])+?)\*(?![\w*])|(?<![\w\\])_((?:\\.|[^_\\\n])+?)_(?!\w)|\\([\\`*_[\]()!#.-])/gi;

function enLinea(texto: string): ReactNode[] {
  const salida: ReactNode[] = [];
  let ultimo = 0;

  for (const m of texto.matchAll(MARCAS)) {
    const inicio = m.index ?? 0;
    if (inicio > ultimo) salida.push(texto.slice(ultimo, inicio));
    const k = salida.length;

    if (m[1] !== undefined) {
      salida.push(
        <code
          key={k}
          style={MONO}
          className="rounded bg-surface-container px-1 py-0.5 text-[0.9em] text-on-surface"
        >
          {m[1]}
        </code>,
      );
    } else if (m[3] !== undefined) {
      salida.push(<ImagenForo key={k} id={m[3]} nombre={m[2].replace(/\\(.)/g, "$1")} />);
    } else if (m[4] !== undefined) {
      salida.push(
        <a
          key={k}
          href={m[5]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-2"
        >
          {enLinea(m[4])}
        </a>,
      );
    } else if (m[6] !== undefined) {
      salida.push(
        <strong key={k} className="font-semibold text-on-surface">
          {enLinea(m[6])}
        </strong>,
      );
    } else if (m[9] !== undefined) {
      salida.push(m[9]);
    } else {
      salida.push(<em key={k}>{enLinea(m[7] ?? m[8])}</em>);
    }

    ultimo = inicio + m[0].length;
  }

  if (ultimo < texto.length) salida.push(texto.slice(ultimo));
  return salida;
}

/** Una imagen del almacén: se pide con la sesión y se pinta desde un blob. */
function ImagenForo({ id, nombre }: { id: string; nombre: string }) {
  const url = useArchivoLocal(id);

  if (!url) {
    return (
      <span className="my-1 flex h-32 w-48 items-center justify-center rounded-lg bg-surface-container text-on-surface-variant">
        <ImageIcon size={20} strokeWidth={1.75} aria-label={nombre || "Imagen"} />
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={nombre}
      className="my-1 block max-h-80 max-w-full rounded-lg border border-outline-variant object-contain"
    />
  );
}
