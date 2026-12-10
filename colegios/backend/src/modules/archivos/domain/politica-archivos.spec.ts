import type { AppConfig } from '../../../shared/config/config.module';
import {
  MAXIMO_BYTES_ARCHIVO,
  MAXIMO_BYTES_TRABAJO,
  PoliticaArchivos,
} from './politica-archivos';

export function zipDe(nombres: string[]): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let offset = 0;
  for (const nombre of nombres) {
    const texto = Buffer.from(nombre);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(texto.length, 26);
    locales.push(local, texto);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(texto.length, 28);
    central.writeUInt32LE(offset, 42);
    centrales.push(central, texto);
    offset += local.length + texto.length;
  }
  const directorio = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50);
  fin.writeUInt16LE(nombres.length, 8);
  fin.writeUInt16LE(nombres.length, 10);
  fin.writeUInt32LE(directorio.length, 12);
  fin.writeUInt32LE(offset, 16);
  return Buffer.concat([...locales, directorio, fin]);
}

/** CFB mínimo con cabecera, FAT y directorio independiente. */
function oleDe(nombres: string[], version: 3 | 4 = 3): Buffer {
  const sectorBytes = version === 3 ? 512 : 4096;
  const archivo = Buffer.alloc(3 * sectorBytes);
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(archivo);
  archivo.writeUInt16LE(version, 26);
  archivo.writeUInt16LE(0xfffe, 28);
  archivo.writeUInt16LE(version === 3 ? 9 : 12, 30);
  archivo.writeUInt32LE(1, 44);
  archivo.writeUInt32LE(1, 48);
  archivo.writeUInt32LE(0xfffffffe, 68);
  archivo.fill(0xff, 76, 512);
  archivo.writeUInt32LE(0, 76);
  archivo.fill(0xff, sectorBytes, sectorBytes * 2);
  archivo.writeUInt32LE(0xfffffffd, sectorBytes);
  archivo.writeUInt32LE(0xfffffffe, sectorBytes + 4);
  ['Root Entry', ...nombres].forEach((nombre, index) => {
    const inicio = sectorBytes * 2 + index * 128;
    const texto = Buffer.from(`${nombre}\0`, 'utf16le');
    texto.copy(archivo, inicio);
    archivo.writeUInt16LE(texto.length, inicio + 64);
    archivo[inicio + 66] = index === 0 ? 5 : 2;
  });
  return archivo;
}

describe('política de archivos', () => {
  const politica = new PoliticaArchivos({
    get: () => 25 * 1024 * 1024,
  } as unknown as AppConfig);
  const pdf = Buffer.from('%PDF-1.7\ncontenido\n%%EOF');
  const docx =
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  it('limita las imágenes de perfil a 5 MiB aunque una configuración permita más', () => {
    expect(politica.bytesMaximosDe('avatares')).toBe(MAXIMO_BYTES_ARCHIVO);
    expect(() =>
      politica.exigirTamano(MAXIMO_BYTES_ARCHIVO, 'avatares'),
    ).not.toThrow();
    expect(() =>
      politica.exigirTamano(MAXIMO_BYTES_ARCHIVO + 1, 'avatares'),
    ).toThrow();
    expect(() => politica.exigirTamano(-1, 'avatares')).toThrow();
  });

  it.each(['entregas', 'contenido', 'mensajes'])(
    'admite hasta 50 MiB en %s y nunca más',
    (ambito) => {
      const amplia = new PoliticaArchivos({
        get: () => 80 * 1024 * 1024,
      } as unknown as AppConfig);
      expect(amplia.bytesMaximosDe(ambito)).toBe(MAXIMO_BYTES_TRABAJO);
      expect(() =>
        amplia.exigirTamano(MAXIMO_BYTES_TRABAJO, ambito),
      ).not.toThrow();
      expect(() =>
        amplia.exigirTamano(MAXIMO_BYTES_TRABAJO + 1, ambito),
      ).toThrow('El archivo supera el límite de 50 MB');
    },
  );

  it('admite un documento escolar pero rechaza script renombrado como PDF', () => {
    expect(() =>
      politica.exigirContenido(
        'contenido',
        'lección.pdf',
        'application/pdf',
        pdf,
      ),
    ).not.toThrow();
    expect(() =>
      politica.exigirContenido(
        'contenido',
        'lección.pdf',
        'application/pdf',
        Buffer.from('<?php echo 1;'),
      ),
    ).toThrow();
  });

  it.each([
    'pago.PHP.pdf',
    'foto.JS.png',
    '../tarea.pdf',
    'tarea\r\n.pdf',
    'tarea.pdf:script',
    'tarea.exe',
  ])('rechaza nombre peligroso %s', (nombre) => {
    expect(() => politica.exigirNombre(nombre)).toThrow();
  });

  it('Office exige un directorio ZIP estructurado y el documento esperado', () => {
    const archivo = zipDe(['[Content_Types].xml', 'word/document.xml']);
    expect(() =>
      politica.exigirContenido('entregas', 'trabajo.docx', docx, archivo),
    ).not.toThrow();
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'trabajo.docx',
        docx,
        zipDe(['otro.txt']),
      ),
    ).toThrow();
    const falso = Buffer.from(
      'PK\x03\x04[Content_Types].xml word/document.xml',
    );
    expect(() =>
      politica.exigirContenido('entregas', 'trabajo.docx', docx, falso),
    ).toThrow();
  });

  it('rechaza nombres diferentes entre las cabeceras locales y el directorio ZIP', () => {
    const archivo = zipDe(['material.txt']);
    archivo.write('oculto__.exe', 30);
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'material.zip',
        'application/zip',
        archivo,
      ),
    ).toThrow();
  });

  it.each([3, 4] as const)(
    'mantiene Word OLE versión %i con directorio válido',
    (version) => {
      expect(() =>
        politica.exigirContenido(
          'entregas',
          'tarea.doc',
          'application/msword',
          oleDe(['WordDocument', '1Table'], version),
        ),
      ).not.toThrow();
    },
  );

  it.each([
    ['tarea.xls', 'application/vnd.ms-excel', 'Workbook'],
    ['tarea.ppt', 'application/vnd.ms-powerpoint', 'PowerPoint Document'],
  ])('mantiene documento OLE válido %s', (nombre, mime, stream) => {
    expect(() =>
      politica.exigirContenido('entregas', nombre, mime, oleDe([stream])),
    ).not.toThrow();
  });

  it('no acepta un MSI, una cabecera OLE suelta ni un Office con macros renombrados', () => {
    for (const archivo of [
      oleDe(['_StringPool', '_Tables']),
      Buffer.from('d0cf11e0a1b11ae1', 'hex'),
      oleDe(['Workbook', '_VBA_PROJECT']),
    ]) {
      expect(() =>
        politica.exigirContenido(
          'entregas',
          'tarea.xls',
          'application/vnd.ms-excel',
          archivo,
        ),
      ).toThrow();
    }
  });

  it('corta ciclos y referencias FAT fuera del archivo con error de dominio', () => {
    const archivo = oleDe(['Workbook']);
    archivo.writeUInt32LE(1, 516);
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'tarea.xls',
        'application/vnd.ms-excel',
        archivo,
      ),
    ).toThrow(/Office antiguo/);
    archivo.writeUInt32LE(0xffffff, 516);
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'tarea.xls',
        'application/vnd.ms-excel',
        archivo,
      ),
    ).toThrow(/Office antiguo/);
  });

  it.each([
    '../fuera.txt',
    'tarea.PHP.pdf',
    'script.js',
    'word/vbaProject.bin',
  ])('bloquea contenido ZIP peligroso %s', (nombre) => {
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'tarea.zip',
        'application/zip',
        zipDe([nombre]),
      ),
    ).toThrow();
  });

  it('rechaza directorios ZIP truncados y tamaños expandidos abusivos', () => {
    const archivo = zipDe(['material.txt']);
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'tarea.zip',
        'application/zip',
        archivo.subarray(0, -1),
      ),
    ).toThrow();
    const central = archivo.indexOf(Buffer.from('504b0102', 'hex'));
    archivo.writeUInt32LE(0xffffffff, central + 24);
    expect(() =>
      politica.exigirContenido(
        'entregas',
        'tarea.zip',
        'application/zip',
        archivo,
      ),
    ).toThrow();
  });
});
