/**
 * El cuerpo de un post en texto llano: quita las marcas de Markdown que pone
 * `EditorForo`. Lo usa el adelanto de dos renglones del listado, donde un
 * `**` suelto o una imagen no tienen sitio.
 *
 * Los caracteres escapados (`\*`) son texto escrito, no marcas: se apartan
 * antes de limpiar y se devuelven al final.
 */
export function textoPlano(texto: string): string {
  const escapados: string[] = [];
  const apartado = texto.replace(/\\([\\`*_[\]()!#.-])/g, (_, c: string) => {
    escapados.push(c);
    return `\u{F0000}${escapados.length - 1}\u{F0001}`;
  });

  return apartado
    .replace(/^\s*```.*$/gm, "")
    .replace(/!\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)/g, "")
    .replace(/\[([^\]\n]+)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, "$1")
    .replace(/\*\*|`/g, "")
    .replace(/(^|[^\w*])\*([^*\n]+)\*/g, "$1$2")
    .replace(/(^|\W)_([^_\n]+)_(?!\w)/g, "$1$2")
    .replace(/\n{2,}/g, "\n")
    .replace(/\u{F0000}(\d+)\u{F0001}/gu, (_, i: string) => escapados[Number(i)])
    .trim();
}
