import type { JSONContent } from "@tiptap/react";

/* ────────────────────────────────────────────────────────────
   Del documento del editor (Tiptap) al Markdown que guarda el
   servidor y que `CuerpoForo` sabe leer. Solo lo que el editor
   permite: párrafos, listas, bloques de código, imágenes del
   almacén y las marcas de negrita, cursiva, código y enlace.

   La cursiva sale con `_` y no con `*`: pegada a una negrita,
   `***` no se puede leer sin ambigüedad y `**_…_**` sí.
   ──────────────────────────────────────────────────────────── */

/** Orden en que se anidan las marcas: el enlace por fuera, el código por dentro. */
const ORDEN_MARCAS = ["link", "bold", "italic", "code"] as const;
type Marca = { type: string; attrs?: Record<string, unknown> };

export function aMarkdown(doc: JSONContent): string {
  return bloques(doc.content ?? []).join("\n\n");
}

function bloques(nodos: JSONContent[]): string[] {
  const salida: string[] = [];
  for (const nodo of nodos) {
    const md = bloque(nodo);
    if (md !== null) salida.push(md);
  }
  // Los párrafos vacíos del final no se guardan.
  while (salida.length && !salida[salida.length - 1].trim()) salida.pop();
  return salida;
}

function bloque(nodo: JSONContent): string | null {
  switch (nodo.type) {
    case "paragraph":
      return protegerInicios(enLinea(nodo.content ?? []));
    case "bulletList":
    case "orderedList": {
      const inicio = Number(nodo.attrs?.start ?? 1);
      return items(nodo, nodo.type === "orderedList" ? inicio : null).join("\n");
    }
    case "codeBlock":
      return "```\n" + (nodo.content ?? []).map((t) => t.text ?? "").join("") + "\n```";
    case "image": {
      const id = nodo.attrs?.archivoId;
      if (typeof id !== "string") return null;
      return `![${escapar(String(nodo.attrs?.alt ?? ""))}](archivo:${id})`;
    }
    default:
      return null;
  }
}

/**
 * Los renglones de una lista. El lector no anida, así que una sublista sale
 * como más renglones de la misma lista en vez de perderse.
 */
function items(lista: JSONContent, numero: number | null): string[] {
  const salida: string[] = [];
  let n = numero ?? 0;
  for (const item of lista.content ?? []) {
    const partes: string[] = [];
    const anidadas: string[] = [];
    for (const hijo of item.content ?? []) {
      if (hijo.type === "bulletList" || hijo.type === "orderedList") {
        anidadas.push(...items(hijo, hijo.type === "orderedList" ? 1 : null));
      } else if (hijo.type === "paragraph") {
        partes.push(enLinea(hijo.content ?? []).replace(/\n/g, " "));
      }
    }
    salida.push(`${numero === null ? "-" : `${n++}.`} ${partes.join(" ")}`, ...anidadas);
  }
  return salida;
}

/** El contenido de un párrafo, abriendo y cerrando marcas solo donde cambian. */
function enLinea(nodos: JSONContent[]): string {
  let salida = "";
  let abiertas: Marca[] = [];

  const cerrarHasta = (k: number) => {
    for (let j = abiertas.length - 1; j >= k; j--) salida += cierre(abiertas[j]);
    abiertas = abiertas.slice(0, k);
  };

  for (const nodo of nodos) {
    if (nodo.type === "hardBreak") {
      cerrarHasta(0);
      salida += "\n";
      continue;
    }
    if (nodo.type !== "text" || !nodo.text) continue;

    const marcas = ((nodo.marks ?? []) as Marca[])
      .filter((m) => (ORDEN_MARCAS as readonly string[]).includes(m.type))
      .sort(
        (a, b) =>
          ORDEN_MARCAS.indexOf(a.type as (typeof ORDEN_MARCAS)[number]) -
          ORDEN_MARCAS.indexOf(b.type as (typeof ORDEN_MARCAS)[number]),
      );

    let k = 0;
    while (k < abiertas.length && k < marcas.length && igual(abiertas[k], marcas[k])) k++;
    cerrarHasta(k);
    for (const marca of marcas.slice(k)) salida += apertura(marca);
    abiertas = marcas;

    const enCodigo = marcas.some((m) => m.type === "code");
    salida += enCodigo ? nodo.text.replace(/`/g, "'") : escapar(nodo.text);
  }

  cerrarHasta(0);
  return salida;
}

function igual(a: Marca, b: Marca): boolean {
  return a.type === b.type && (a.type !== "link" || a.attrs?.href === b.attrs?.href);
}

function apertura(marca: Marca): string {
  switch (marca.type) {
    case "link":
      return "[";
    case "bold":
      return "**";
    case "italic":
      return "_";
    default:
      return "`";
  }
}

function cierre(marca: Marca): string {
  switch (marca.type) {
    case "link":
      return `](${direccion(String(marca.attrs?.href ?? ""))})`;
    case "bold":
      return "**";
    case "italic":
      return "_";
    default:
      return "`";
  }
}

/** Una dirección sin esquema se toma como web; los paréntesis y blancos se codifican. */
function direccion(href: string): string {
  const completa = /^[a-z][\w+.-]*:/i.test(href) ? href : `https://${href}`;
  return completa.replace(/[()\s]/g, (c) => encodeURIComponent(c));
}

/** El texto escrito tal cual: sus `*`, `_` o corchetes no deben volverse formato. */
function escapar(texto: string): string {
  return texto.replace(/[\\`*_[\]]/g, "\\$&");
}

/**
 * Un renglón que empieza por «- » o «1. » se leería como lista. Si eso lo
 * escribió alguien en un párrafo, se escapa la marca.
 */
function protegerInicios(parrafo: string): string {
  return parrafo
    .split("\n")
    .map((r) => r.replace(/^(\s*)-(\s)/, "$1\\-$2").replace(/^(\s*)(\d+)([.)])(\s)/, "$1$2\\$3$4"))
    .join("\n");
}
