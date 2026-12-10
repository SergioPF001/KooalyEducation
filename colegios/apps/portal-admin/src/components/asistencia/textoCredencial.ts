import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib'
import type { PiezaCredencial } from '@kooaly/api'
import { MM_POR_PT } from './disenoCredencial'

export type FuentesCredencial = Record<'sans' | 'sansBold' | 'serif' | 'serifBold' | 'mono' | 'monoBold', PDFFont>
export async function fuentesCredencial(doc: PDFDocument): Promise<FuentesCredencial> {
  const [sans, sansBold, serif, serifBold, mono, monoBold] = await Promise.all([
    StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.Courier, StandardFonts.CourierBold,
  ].map(font => doc.embedFont(font)))
  return { sans, sansBold, serif, serifBold, mono, monoBold }
}
let fuentes: Promise<FuentesCredencial> | undefined
export const fuentesVistaCredencial = () => fuentes ??= PDFDocument.create().then(fuentesCredencial)
export const fuenteDePieza = (p: PiezaCredencial, fuentes: FuentesCredencial) => fuentes[`${p.fuente}${p.negrita ? 'Bold' : ''}`]

export function textoImprimible(texto: string, fuente: PDFFont) {
  let salida = ''
  for (const c of texto) {
    if (c === '\n') { salida += c; continue }
    try { fuente.encodeText(c); salida += c } catch {
      const base = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      try { fuente.encodeText(base); salida += base } catch { salida += '?' }
    }
  }
  return salida
}

/** Identical line breaking and font metrics in the SVG editor and vector PDF. */
export function lineasCredencial(texto: string, p: PiezaCredencial, fuente: PDFFont) {
  const limpio = textoImprimible(texto, fuente)
  const ancho = p.ancho / MM_POR_PT
  let tamano = p.tamano
  const cortar = (size: number) => {
    const lineas: string[] = []
    for (const parrafo of limpio.split('\n')) {
      let linea = ''
      for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
        if (linea && fuente.widthOfTextAtSize(`${linea} ${palabra}`, size) > ancho) { lineas.push(linea); linea = '' }
        for (const letra of (linea ? ' ' : '') + palabra) {
          if (linea && fuente.widthOfTextAtSize(linea + letra, size) > ancho) { lineas.push(linea); linea = '' }
          linea += letra
        }
      }
      lineas.push(linea)
    }
    return lineas
  }
  let lineas = cortar(tamano)
  while (tamano > Math.max(5, p.tamano * .7) && lineas.length * tamano * 1.2 * MM_POR_PT > p.alto) { tamano -= .25; lineas = cortar(tamano) }
  const maximo = Math.max(1, Math.floor(p.alto / (tamano * 1.2 * MM_POR_PT)))
  if (lineas.length > maximo) {
    lineas = lineas.slice(0, maximo)
    let ultima = lineas[maximo - 1]
    while (ultima && fuente.widthOfTextAtSize(ultima + '…', tamano) > ancho) ultima = ultima.slice(0, -1)
    lineas[maximo - 1] = ultima + '…'
  }
  return { tamano, lineas, interlinea: tamano * 1.2 * MM_POR_PT }
}
