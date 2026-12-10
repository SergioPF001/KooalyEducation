/*
 * El navegador genera los PDF con el renderer que ya usa la descarga
 * individual, y este Worker ensambla el ZIP con los bytes resultantes.
 *
 * Los PDF ya vienen comprimidos internamente; el ZIP usa el método «store»
 * para no gastar CPU intentando comprimirlos una segunda vez. Es un ZIP
 * estándar, compatible con Explorer, Finder y cualquier lector habitual.
 */

type Entrada =
  | { tipo: 'agregar'; id: number; nombre: string; bytes: ArrayBuffer }
  | { tipo: 'finalizar' }

type Archivo = { nombre: string; bytes: Uint8Array }

let archivos: Archivo[] = []
const puerto = self as unknown as {
  postMessage: (mensaje: unknown, transferibles?: Transferable[]) => void
}

const codificar = new TextEncoder()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function encabezado(longitud: number, escribir: (vista: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(longitud)
  escribir(new DataView(bytes.buffer))
  return bytes
}

function unir(partes: Uint8Array[]): Uint8Array {
  const resultado = new Uint8Array(partes.reduce((total, parte) => total + parte.length, 0))
  let desde = 0
  for (const parte of partes) {
    resultado.set(parte, desde)
    desde += parte.length
  }
  return resultado
}

/** Empaqueta entradas sin volver a comprimir los PDF, en formato ZIP clásico. */
function zipDe(entradas: Archivo[]): Uint8Array {
  const locales: Uint8Array[] = []
  const centrales: Uint8Array[] = []
  let desplazamiento = 0

  for (const archivo of entradas) {
    const nombre = codificar.encode(archivo.nombre)
    const crc = crc32(archivo.bytes)
    const local = encabezado(30, vista => {
      vista.setUint32(0, 0x04034b50, true)
      vista.setUint16(4, 20, true)
      vista.setUint16(6, 0x0800, true) // Nombre UTF-8.
      vista.setUint16(8, 0, true) // «store»: el PDF ya está comprimido.
      vista.setUint32(14, crc, true)
      vista.setUint32(18, archivo.bytes.length, true)
      vista.setUint32(22, archivo.bytes.length, true)
      vista.setUint16(26, nombre.length, true)
    })
    locales.push(local, nombre, archivo.bytes)

    const central = encabezado(46, vista => {
      vista.setUint32(0, 0x02014b50, true)
      vista.setUint16(4, 20, true)
      vista.setUint16(6, 20, true)
      vista.setUint16(8, 0x0800, true)
      vista.setUint16(10, 0, true)
      vista.setUint32(16, crc, true)
      vista.setUint32(20, archivo.bytes.length, true)
      vista.setUint32(24, archivo.bytes.length, true)
      vista.setUint16(28, nombre.length, true)
      vista.setUint32(42, desplazamiento, true)
    })
    centrales.push(central, nombre)
    desplazamiento += local.length + nombre.length + archivo.bytes.length
  }

  const tamanoCentral = centrales.reduce((total, parte) => total + parte.length, 0)
  const cierre = encabezado(22, vista => {
    vista.setUint32(0, 0x06054b50, true)
    vista.setUint16(8, entradas.length, true)
    vista.setUint16(10, entradas.length, true)
    vista.setUint32(12, tamanoCentral, true)
    vista.setUint32(16, desplazamiento, true)
  })
  return unir([...locales, ...centrales, cierre])
}

async function manejar(mensaje: Entrada) {
  if (mensaje.tipo === 'finalizar') {
    const resultado = zipDe(archivos)
    archivos = []
    const bytes = resultado.buffer as ArrayBuffer
    puerto.postMessage({ tipo: 'finalizado', bytes }, [bytes])
    return
  }

  try {
    archivos.push({ nombre: mensaje.nombre, bytes: new Uint8Array(mensaje.bytes) })
    puerto.postMessage({ tipo: 'procesada', id: mensaje.id })
  } catch (error) {
    puerto.postMessage({
      tipo: 'error',
      id: mensaje.id,
      mensaje: error instanceof Error ? error.message : 'No se pudo generar una de las boletas.',
    })
  }
}

self.addEventListener('message', evento => {
  void manejar(evento.data as Entrada)
})
