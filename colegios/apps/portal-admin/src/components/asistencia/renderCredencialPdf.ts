import QRCode from 'qrcode'
import { PDFDocument, rgb, pushGraphicsState, popGraphicsState, moveTo, lineTo, appendBezierCurve, closePath, clip, endPath, type PDFPage, type PDFImage } from 'pdf-lib'
import type { DisenoCredencialQr, PiezaCredencial } from '@kooaly/api'
import { contenidoQr, type EntradaWorker } from './contratoQr'
import { MM_POR_PT, ordenarPiezas, textoCredencial } from './disenoCredencial'
import { fuenteDePieza, fuentesCredencial, lineasCredencial, textoImprimible } from './textoCredencial'

const PT = 1 / MM_POR_PT
const color = (hex: string) => rgb(...hex.slice(1).match(/../g)!.map(v => parseInt(v, 16) / 255) as [number, number, number])
function recorte(pagina: PDFPage, x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2), k = .5522847498
  pagina.pushOperators(pushGraphicsState(), moveTo(x + r, y), lineTo(x + w - r, y), appendBezierCurve(x + w - r + k*r, y, x + w, y + r - k*r, x + w, y + r), lineTo(x + w, y + h - r), appendBezierCurve(x + w, y + h - r + k*r, x + w - r + k*r, y + h, x + w - r, y + h), lineTo(x + r, y + h), appendBezierCurve(x + r - k*r, y + h, x, y + h - r + k*r, x, y + h - r), lineTo(x, y + r), appendBezierCurve(x, y + r - k*r, x + r - k*r, y, x + r, y), closePath(), clip(), endPath())
}
function datosImagen(url: string): Uint8Array | Promise<Uint8Array> {
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0))
  return fetch(url).then(async r => { if (!r.ok) throw new Error('No se pudo cargar el logo del colegio.'); return new Uint8Array(await r.arrayBuffer()) })
}
function dibujarImagen(pagina: PDFPage, imagen: PDFImage, x: number, y: number, w: number, h: number, pieza?: PiezaCredencial) {
  const factor = (pieza?.ajuste === 'cubrir' ? Math.max : Math.min)(w / imagen.width, h / imagen.height)
  const ancho = imagen.width * factor, alto = imagen.height * factor
  recorte(pagina, x, y, w, h, (pieza?.radio ?? 0) * PT)
  pagina.drawImage(imagen, { x: x + (w - ancho) / 2, y: y + (h - alto) / 2, width: ancho, height: alto, opacity: pieza?.opacidad ?? 1 })
  pagina.pushOperators(popGraphicsState())
}
function dibujarQr(pagina: PDFPage, id: string, pieza: PiezaCredencial, x: number, y: number, lado: number, logo: PDFImage) {
  const qr = QRCode.create(contenidoQr(id), { errorCorrectionLevel: 'H' })
  const modulo = lado / (qr.modules.size + 8)
  if (!pieza.fondoTransparente) pagina.drawRectangle({ x, y, width: lado, height: lado, color: rgb(1, 1, 1) })
  for (let fila = 0; fila < qr.modules.size; fila++) {
    let col = 0
    while (col < qr.modules.size) {
      if (!qr.modules.get(fila, col)) { col++; continue }
      const inicio = col
      while (col < qr.modules.size && qr.modules.get(fila, col)) col++
      pagina.drawRectangle({ x: x + (inicio + 4) * modulo, y: y + lado - (fila + 5) * modulo, width: (col - inicio) * modulo + .005, height: modulo + .005, color: color(pieza.color) })
    }
  }
  if (pieza.logoCentro) {
    if (!pieza.fondoTransparente) pagina.drawRectangle({ x: x + lado * .385, y: y + lado * .385, width: lado * .23, height: lado * .23, color: rgb(1, 1, 1) })
    dibujarImagen(pagina, logo, x + lado * .41, y + lado * .41, lado * .18, lado * .18)
  }
}

/** The PDF stays vector-based: only uploaded pictures are raster images. */
export async function crearPdfCredenciales(mensaje: EntradaWorker, avanzar: (hechas: number, total: number) => void = () => {}) {
  const doc = await PDFDocument.create()
  doc.setTitle(mensaje.titulo); doc.setAuthor(mensaje.institucion); doc.setCreator('Kooaly')
  const fuentes = await fuentesCredencial(doc)
  const imagenes = new Map<string, PDFImage>()
  const imagen = async (url: string) => {
    const cache = imagenes.get(url)
    if (cache) return cache
    const bytes = await datosImagen(url)
    const cargada = bytes[0] === 137 ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    imagenes.set(url, cargada)
    return cargada
  }
  const logo = await imagen(mensaje.logoUrl)
  const d: DisenoCredencialQr = mensaje.diseno
  for (const p of d.piezas) if (p.visible && p.imagen) await imagen(p.imagen)
  const hoja = { ancho: 210 * PT, alto: 297 * PT }, w = d.ancho * PT, h = d.alto * PT, gap = 6 * PT
  const columnas = Math.max(1, Math.floor((hoja.ancho - 20 * PT + gap) / (w + gap)))
  const filas = Math.max(1, Math.floor((hoja.alto - 24 * PT + gap) / (h + gap)))
  const porHoja = columnas * filas
  let pagina: PDFPage
  for (let indice = 0; indice < mensaje.alumnos.length; indice++) {
    const posicion = indice % porHoja
    if (posicion === 0) {
      pagina = doc.addPage([hoja.ancho, hoja.alto])
      if (mensaje.alumnos.length > 1) {
        const pie = textoImprimible(`${mensaje.titulo} · Hoja ${Math.floor(indice / porHoja) + 1} de ${Math.ceil(mensaje.alumnos.length / porHoja)}`, fuentes.sans)
        pagina.drawText(pie, { x: 10 * PT, y: 7 * PT, size: 7, font: fuentes.sans, color: rgb(.4, .45, .5) })
      }
    }
    const unica = mensaje.alumnos.length === 1
    const x = unica ? (hoja.ancho - w) / 2 : (hoja.ancho - (columnas * w + (columnas - 1) * gap)) / 2 + (posicion % columnas) * (w + gap)
    const y = unica ? (hoja.alto - h) / 2 : hoja.alto - (hoja.alto - (filas * h + (filas - 1) * gap)) / 2 - (Math.floor(posicion / columnas) + 1) * h - Math.floor(posicion / columnas) * gap
    const alumno = mensaje.alumnos[indice]
    recorte(pagina!, x, y, w, h, d.radio * PT)
    pagina!.drawRectangle({ x, y, width: w, height: h, color: color(d.fondo) })
    for (const p of ordenarPiezas(d.piezas)) {
      const px = x + p.x * PT, py = y + h - (p.y + p.alto) * PT, pw = p.ancho * PT, ph = p.alto * PT
      if (p.tipo === 'texto') {
        const font = fuenteDePieza(p, fuentes)
        const { tamano, lineas, interlinea } = lineasCredencial(textoCredencial(p, alumno, mensaje.institucion), p, font)
        recorte(pagina!, px, py, pw, ph, 0)
        lineas.forEach((linea, i) => {
          const ancho = font.widthOfTextAtSize(linea, tamano)
          const base = p.y + Math.max(0, (p.alto - lineas.length * interlinea) / 2) + tamano * MM_POR_PT * .9 + i * interlinea
          pagina!.drawText(linea, { x: px + (p.alineacion === 'centro' ? (pw - ancho) / 2 : p.alineacion === 'derecha' ? pw - ancho : 0), y: y + h - base * PT, font, size: tamano, color: color(p.color), opacity: p.opacidad })
        })
        pagina!.pushOperators(popGraphicsState())
      } else if (p.tipo === 'qr') dibujarQr(pagina!, alumno.alumnoId, p, px, py, pw, logo)
      else if (p.tipo === 'logo' || p.tipo === 'imagen') dibujarImagen(pagina!, p.imagen ? imagenes.get(p.imagen)! : logo, px, py, pw, ph, p)
      else if (p.tipo === 'elipse') pagina!.drawEllipse({ x: px + pw / 2, y: py + ph / 2, xScale: pw / 2, yScale: ph / 2, color: color(p.color), opacity: p.opacidad })
      else { recorte(pagina!, px, py, pw, ph, p.radio * PT); pagina!.drawRectangle({ x: px, y: py, width: pw, height: ph, color: color(p.color), opacity: p.opacidad }); pagina!.pushOperators(popGraphicsState()) }
    }
    pagina!.pushOperators(popGraphicsState())
    pagina!.drawRectangle({ x, y, width: w, height: h, borderWidth: .3, borderColor: rgb(.82, .85, .89), borderOpacity: .6 })
    avanzar(indice + 1, mensaje.alumnos.length)
  }
  return doc.save()
}
