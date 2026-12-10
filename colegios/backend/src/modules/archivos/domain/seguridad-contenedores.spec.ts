import {
  exigirOfficeOle,
  leerDirectorioZip,
  nombrePeligroso,
} from './seguridad-contenedores';

describe('nombrePeligroso', () => {
  it.each([
    'base.sql',
    'respaldo.dump',
    'tarea/borrar-todo.SQL',
    'instalador.msi',
    'virus.exe',
    'script.js',
    'pagina.html',
    'logo.svg',
    'factura.php.pdf',
    'disco.iso',
    'ayuda.chm',
    'macro.xlsm',
  ])('rechaza «%s»', (nombre) => {
    expect(nombrePeligroso(nombre)).toBe(true);
  });

  it.each([
    'tarea.pdf',
    'informe final.docx',
    'notas.xlsx',
    'foto.jpg',
    'maqueta.zip',
    'sqlite-apuntes.pdf',
    'javascript-basico.pdf',
  ])('acepta «%s» (el nombre puede mencionar el tipo sin serlo)', (nombre) => {
    expect(nombrePeligroso(nombre)).toBe(false);
  });
});

function oleDe(nombres: string[]): Buffer {
  const b = Buffer.alloc(1536);
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(b);
  b.writeUInt16LE(3, 26);
  b.writeUInt16LE(0xfffe, 28);
  b.writeUInt16LE(9, 30);
  b.writeUInt32LE(1, 44);
  b.writeUInt32LE(0, 48);
  b.writeUInt32LE(1, 76);
  b.fill(0xff, 1024);
  b.writeUInt32LE(0xfffffffe, 1024);
  for (const [i, nombre] of nombres.entries()) {
    const texto = Buffer.from(`${nombre}\0`, 'utf16le');
    texto.copy(b, 512 + i * 128);
    b.writeUInt16LE(texto.length, 512 + i * 128 + 64);
    b[512 + i * 128 + 66] = 2;
  }
  return b;
}
describe('Contenedores reales y falsificaciones', () => {
  it('conserva Office antiguo reconocido, no un MSI con la misma firma', () => {
    expect(() =>
      exigirOfficeOle(oleDe(['WordDocument', '1Table']), '.doc'),
    ).not.toThrow();
    expect(() => exigirOfficeOle(oleDe(['Workbook']), '.xls')).not.toThrow();
    expect(() =>
      exigirOfficeOle(oleDe(['PowerPoint Document']), '.ppt'),
    ).not.toThrow();
    expect(() => exigirOfficeOle(oleDe(['MSI Database']), '.doc')).toThrow();
  });
  it('rechaza macros, estructuras truncadas y cadenas cíclicas', () => {
    expect(() => exigirOfficeOle(oleDe(['Workbook', 'VBA']), '.xls')).toThrow();
    expect(() => exigirOfficeOle(Buffer.alloc(20), '.doc')).toThrow();
    const ciclo = oleDe(['Workbook']);
    ciclo.writeUInt32LE(0, 1024);
    expect(() => exigirOfficeOle(ciclo, '.xls')).toThrow();
  });
  it('no permite nombres locales ZIP distintos del directorio central', () => {
    const b = Buffer.alloc(116);
    b.writeUInt32LE(0x04034b50);
    b.writeUInt16LE(9, 26);
    b.write('virus.exe', 30);
    b.writeUInt32LE(0x02014b50, 39);
    b.writeUInt16LE(9, 67);
    b.write('tarea.pdf', 85);
    b.writeUInt32LE(0x06054b50, 94);
    b.writeUInt16LE(1, 102);
    b.writeUInt16LE(1, 104);
    b.writeUInt32LE(55, 106);
    b.writeUInt32LE(39, 110);
    expect(() => leerDirectorioZip(b, b.length, b)).toThrow();
  });
});
