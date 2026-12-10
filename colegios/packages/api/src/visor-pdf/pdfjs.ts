/**
 * pdf.js: carga bajo demanda y apertura de documentos.
 *
 * La biblioteca y su visor pesan cerca de un mega y solo hacen falta al abrir
 * un PDF, así que no viajan con la página: se piden la primera vez y quedan en
 * memoria para los siguientes.
 */
import type { PDFDocumentLoadingTask } from 'pdfjs-dist'
import urlTrabajador from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { descargarTramo } from '../archivos'

export type ModuloPdfjs = typeof import('pdfjs-dist')
export type ModuloVisor = typeof import('pdfjs-dist/web/pdf_viewer.mjs')

let carga: Promise<{ pdfjs: ModuloPdfjs; visor: ModuloVisor }> | null = null

/**
 * El orden importa: el visor de pdf.js no importa la biblioteca, la busca en
 * `globalThis.pdfjsLib` al evaluarse. Cargado antes de ponerla ahí, revienta.
 * Por eso va uno detrás del otro y no en dos `import` estáticos.
 */
export function cargarPdfjs() {
  carga ??= (async () => {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = urlTrabajador
    ;(globalThis as { pdfjsLib?: ModuloPdfjs }).pdfjsLib = pdfjs

    const visor = await import('pdfjs-dist/web/pdf_viewer.mjs')
    return { pdfjs, visor }
  })()

  /* Si falla —sin red al pedir el trozo—, el siguiente intento vuelve a
     empezar en vez de heredar la promesa rechazada. */
  carga.catch(() => {
    carga = null
  })

  return carga
}

/*
 * Fuentes estándar, tablas de caracteres, decodificadores y perfiles de color.
 * pdf.js los pide por URL cuando un documento los necesita —una separata con
 * Helvetica sin incrustar, un escaneo en JPEG 2000—; los sirve en cada portal
 * el plugin `recursosPdfjs` de `@kooaly/api/vite`.
 */
const RECURSOS = `${import.meta.env?.BASE_URL ?? '/'}pdfjs/`
const OPCIONES_RECURSOS = {
  cMapUrl: `${RECURSOS}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${RECURSOS}standard_fonts/`,
  wasmUrl: `${RECURSOS}wasm/`,
  iccUrl: `${RECURSOS}iccs/`,
}

/** Lo que pdf.js pide de una vez. Con un mega, una página escaneada son pocos viajes. */
const TAMANO_TRAMO = 1024 * 1024

/**
 * Abre un documento, del almacén o de una URL local.
 *
 * Del almacén se pide por tramos. El primero trae el principio del archivo y,
 * en su `Content-Range`, el tamaño total; con eso pdf.js arranca y pide el
 * resto a medida que lo necesita —la cola con el índice, las páginas que se
 * ven—. Si el servidor no sabe servir tramos y manda el archivo entero, se
 * abre con eso: más lento con archivos grandes, pero igual de bien.
 *
 * `alFallar` avisa de un tramo que no llegó después de abierto: pdf.js no
 * tiene por dónde enterarse y se quedaría esperando.
 */
export async function abrirDocumento(
  pdfjs: ModuloPdfjs,
  origen: { archivoId?: string; url?: string },
  senal: AbortSignal,
  alFallar: (problema: unknown) => void
): Promise<PDFDocumentLoadingTask> {
  const { archivoId, url } = origen

  if (!archivoId) {
    return pdfjs.getDocument({ url, ...OPCIONES_RECURSOS })
  }

  const primero = await descargarTramo(archivoId, 0, TAMANO_TRAMO - 1, senal)
  if (!primero.parcial || primero.total === null) {
    return pdfjs.getDocument({ data: primero.bytes, ...OPCIONES_RECURSOS })
  }

  const transporte = new pdfjs.PDFDataRangeTransport(primero.total, primero.bytes)

  /* pdf.js da el final excluido; `Range` lo quiere incluido. */
  transporte.requestDataRange = (inicio: number, fin: number) => {
    descargarTramo(archivoId, inicio, fin - 1, senal).then(
      tramo => transporte.onDataRange(inicio, tramo.bytes),
      problema => {
        if (!senal.aborted) alFallar(problema)
      }
    )
  }

  return pdfjs.getDocument({
    range: transporte,
    rangeChunkSize: TAMANO_TRAMO,
    /* Sin esto pdf.js baja el resto del archivo en segundo plano en cuanto
       pinta la primera página, que es justo lo que se quiere evitar. */
    disableAutoFetch: true,
    disableStream: true,
    ...OPCIONES_RECURSOS,
  })
}
