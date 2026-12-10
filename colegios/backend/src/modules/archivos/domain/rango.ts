/**
 * Lectura de la cabecera `Range` de una descarga.
 *
 * El visor de PDF pide el documento por tramos: de una separata escaneada de
 * setenta megas lee primero el principio y la cola —donde el PDF guarda su
 * índice— y después solo las páginas que se ven. Sin esto tendría que bajarla
 * entera antes de pintar la primera página.
 *
 * Se admite un tramo por petición. Varios a la vez obligan a responder en
 * `multipart/byteranges`, que ningún portal pide; ante eso se sirve el archivo
 * entero, que es lo que la norma permite hacer con lo que no se entiende.
 */

/** Un tramo de bytes, con los dos extremos incluidos. */
export interface Tramo {
  inicio: number;
  fin: number;
}

export type RangoPedido =
  | { tipo: 'completo' }
  | { tipo: 'tramo'; tramo: Tramo }
  | { tipo: 'insatisfacible' };

export function interpretarRango(
  cabecera: string | undefined,
  total: number,
): RangoPedido {
  if (!cabecera) return { tipo: 'completo' };

  /* Otra unidad o varios tramos no encajan en la expresión y se ignoran. */
  const partes = /^bytes=(\d*)-(\d*)$/.exec(cabecera.trim());
  if (!partes) return { tipo: 'completo' };

  const [, desde, hasta] = partes;
  if (desde === '' && hasta === '') return { tipo: 'completo' };
  if (total === 0) return { tipo: 'insatisfacible' };

  if (desde === '') {
    /* «bytes=-500» son los últimos quinientos. */
    const cola = Number(hasta);
    if (cola === 0) return { tipo: 'insatisfacible' };
    return {
      tipo: 'tramo',
      tramo: { inicio: Math.max(total - cola, 0), fin: total - 1 },
    };
  }

  const inicio = Number(desde);
  if (inicio >= total) return { tipo: 'insatisfacible' };

  const fin = hasta === '' ? total - 1 : Math.min(Number(hasta), total - 1);
  /* Un tramo al revés es una cabecera inválida: se ignora, no se rechaza. */
  if (fin < inicio) return { tipo: 'completo' };

  return { tipo: 'tramo', tramo: { inicio, fin } };
}
