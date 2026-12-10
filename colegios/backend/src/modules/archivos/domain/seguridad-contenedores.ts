import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';

export function contieneControles(texto: string): boolean {
  return Array.from(texto).some(
    (letra) => letra.charCodeAt(0) < 32 || letra.charCodeAt(0) === 127,
  );
}

/**
 * Ejecutables, scripts, volcados SQL y lo que puede esconder uno (imágenes de
 * disco, instaladores, ayudas compiladas, documentos con macros).
 */
const EXTENSION_PELIGROSA =
  /\.(?:exe|dll|com|scr|msi|msp|msix|appx|apk|app|bat|cmd|ps1|psm1|psd1|ps1xml|sh|bash|zsh|php\d*|phtml|phar|js|mjs|cjs|jsx|ts|tsx|vbs|vbe|vb|vba|bas|wsf|wsh|wsc|hta|jar|class|py|pyc|pl|rb|cgi|asp|aspx|jsp|html?|xhtml|svg|lnk|url|reg|inf|scf|pif|cpl|msc|chm|gadget|iso|img|vhdx?|dmg|sql|psql|dump|docm|xlsm|pptm|dotm|xltm|xlam|ppam|xll|xla)(?:\.|$)/i;

/** Revisa cada segmento: «factura.php.pdf» tampoco es un documento aceptable. */
export function nombrePeligroso(nombre: string): boolean {
  return EXTENSION_PELIGROSA.test(nombre);
}

/**
 * El ZIP se inspecciona sin descomprimirlo. Se validan registros reales del
 * directorio central, no palabras sueltas que un archivo falsificado pueda
 * colocar al final. El límite del directorio mantiene constante la memoria.
 */
export const MAXIMO_COLA_ARCHIVO = 512 * 1024;
const MAXIMO_ENTRADAS = 2048;
const MAXIMO_DESCOMPRIMIDO = 100 * 1024 * 1024;

export function leerDirectorioZip(
  cola: Buffer,
  total: number,
  completo?: Buffer,
): Set<string> {
  const rechazar = (): never => {
    throw new ReglaViolada(
      'El archivo ZIP/Office está dañado, cifrado o contiene archivos no permitidos',
    );
  };
  let fin = -1;
  for (let i = cola.length - 22; i >= Math.max(0, cola.length - 65_557); i--) {
    if (
      cola.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + cola.readUInt16LE(i + 20) === cola.length
    ) {
      fin = i;
      break;
    }
  }
  if (fin < 0) return rechazar();
  const cantidad = cola.readUInt16LE(fin + 10);
  const tamano = cola.readUInt32LE(fin + 12);
  const inicio = cola.readUInt32LE(fin + 16);
  const desplazamiento = total - cola.length;
  // No se admiten archivos multidisco/ZIP64 ni directorios fuera de la muestra.
  if (
    cola.readUInt16LE(fin + 4) !== 0 ||
    cola.readUInt16LE(fin + 6) !== 0 ||
    cola.readUInt16LE(fin + 8) !== cantidad ||
    cantidad > MAXIMO_ENTRADAS ||
    inicio < desplazamiento ||
    inicio + tamano !== desplazamiento + fin
  )
    return rechazar();

  const nombres = new Set<string>();
  let cursor = inicio - desplazamiento;
  let expandidos = 0;
  for (let n = 0; n < cantidad; n++) {
    if (cursor + 46 > fin || cola.readUInt32LE(cursor) !== 0x02014b50)
      return rechazar();
    const flags = cola.readUInt16LE(cursor + 8);
    const metodo = cola.readUInt16LE(cursor + 10);
    const comprimidos = cola.readUInt32LE(cursor + 20);
    const expandidosEntrada = cola.readUInt32LE(cursor + 24);
    const largoNombre = cola.readUInt16LE(cursor + 28);
    const largoExtra = cola.readUInt16LE(cursor + 30);
    const largoComentario = cola.readUInt16LE(cursor + 32);
    const offsetLocal = cola.readUInt32LE(cursor + 42);
    const siguiente = cursor + 46 + largoNombre + largoExtra + largoComentario;
    if (
      siguiente > fin ||
      largoNombre === 0 ||
      (flags & 0x2041) !== 0 ||
      ![0, 8].includes(metodo) ||
      cola.readUInt16LE(cursor + 34) !== 0 ||
      offsetLocal + 30 + largoNombre + comprimidos > inicio
    )
      return rechazar();

    const nombre = cola
      .subarray(cursor + 46, cursor + 46 + largoNombre)
      .toString('utf8');
    if (completo) {
      if (
        completo.length !== total ||
        offsetLocal + 30 > completo.length ||
        completo.readUInt32LE(offsetLocal) !== 0x04034b50 ||
        completo.readUInt16LE(offsetLocal + 6) !== flags ||
        completo.readUInt16LE(offsetLocal + 8) !== metodo
      )
        return rechazar();
      const largoLocal = completo.readUInt16LE(offsetLocal + 26);
      const extraLocal = completo.readUInt16LE(offsetLocal + 28);
      if (
        offsetLocal + 30 + largoLocal + extraLocal + comprimidos > inicio ||
        completo
          .subarray(offsetLocal + 30, offsetLocal + 30 + largoLocal)
          .toString('utf8') !== nombre
      )
        return rechazar();
    }
    const normalizado = nombre.replace(/\\/g, '/');
    const partes = normalizado.split('/');
    if (
      contieneControles(nombre) ||
      nombre.includes(':') ||
      normalizado.startsWith('/') ||
      partes.some((p) => p === '..' || p === '.') ||
      nombres.has(normalizado) ||
      nombrePeligroso(nombre) ||
      /(?:^|\/)vbaProject\.bin$/i.test(nombre)
    )
      return rechazar();

    // Los enlaces simbólicos de Unix no son material escolar descargable.
    const modoUnix = cola.readUInt32LE(cursor + 38) >>> 16;
    if ((modoUnix & 0xf000) === 0xa000) return rechazar();
    expandidos += expandidosEntrada;
    if (expandidos > MAXIMO_DESCOMPRIMIDO) return rechazar();
    nombres.add(normalizado);
    cursor = siguiente;
  }
  if (cursor !== fin) return rechazar();
  return nombres;
}

/** OLE/CFB también es la firma de instaladores MSI. Exige las entradas del
 * documento real y rechaza macros/cifrado; no equivale a un motor antivirus.
 */
export function exigirOfficeOle(archivo: Buffer, extension: string): void {
  const rechazar = (): never => {
    throw new ReglaViolada(
      'El archivo Office antiguo no es válido o contiene macros/cifrado',
    );
  };
  if (archivo.length < 512 || archivo.readUInt16LE(28) !== 0xfffe)
    return rechazar();
  const version = archivo.readUInt16LE(26);
  const desplazamiento = archivo.readUInt16LE(30);
  if (
    (version !== 3 || desplazamiento !== 9) &&
    (version !== 4 || desplazamiento !== 12)
  )
    return rechazar();
  const sectorBytes = 2 ** desplazamiento;
  const cantidadSectores = Math.floor(archivo.length / sectorBytes) - 1;
  const sectoresFat = archivo.readUInt32LE(44);
  if (
    archivo.length % sectorBytes ||
    sectoresFat < 1 ||
    sectoresFat > 109 ||
    archivo.readUInt32LE(72) !== 0
  )
    return rechazar();
  const fat: number[] = [];
  for (let n = 0; n < sectoresFat; n++) {
    const id = archivo.readUInt32LE(76 + n * 4);
    if (id >= cantidadSectores || fat.includes(id)) return rechazar();
    fat.push(id);
  }
  const nombres = new Set<string>();
  const visitados = new Set<number>();
  let sector = archivo.readUInt32LE(48);
  while (sector !== 0xfffffffe) {
    if (
      sector >= cantidadSectores ||
      visitados.has(sector) ||
      visitados.size > 1024
    )
      return rechazar();
    visitados.add(sector);
    const base = (sector + 1) * sectorBytes;
    for (let offset = base; offset < base + sectorBytes; offset += 128) {
      const tipo = archivo[offset + 66];
      if (tipo === 0) continue;
      const largo = archivo.readUInt16LE(offset + 64);
      if (![1, 2, 5].includes(tipo) || largo < 2 || largo > 64 || largo % 2)
        return rechazar();
      const nombre = archivo
        .subarray(offset, offset + largo - 2)
        .toString('utf16le');
      if (
        /vba|macros|encryptedpackage|encryptioninfo|ole10native/i.test(nombre)
      )
        return rechazar();
      nombres.add(nombre);
    }
    const indiceFat = Math.floor(sector / (sectorBytes / 4));
    if (indiceFat >= fat.length) return rechazar();
    sector = archivo.readUInt32LE(
      (fat[indiceFat] + 1) * sectorBytes + (sector % (sectorBytes / 4)) * 4,
    );
  }
  const valido =
    extension === '.doc'
      ? nombres.has('WordDocument') &&
        (nombres.has('0Table') || nombres.has('1Table'))
      : extension === '.xls'
        ? nombres.has('Workbook') || nombres.has('Book')
        : extension === '.ppt' && nombres.has('PowerPoint Document');
  if (!valido) return rechazar();
}
