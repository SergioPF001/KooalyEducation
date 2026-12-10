import { createHash } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { AlmacenLocal } from './almacen-local';

describe('almacén privado', () => {
  let raiz: string;
  let almacen: AlmacenLocal;

  beforeEach(async () => {
    raiz = await mkdtemp(join(tmpdir(), 'kooaly-archivos-test-'));
    almacen = new AlmacenLocal(raiz);
  });
  afterEach(async () => {
    await rm(raiz, { recursive: true, force: true });
  });

  it('guarda con UUID y conserva contenido/checksum sin el nombre del cliente', async () => {
    const contenido = Buffer.from('%PDF-1.7\nmaterial\n%%EOF');
    const archivo = await almacen.guardar({
      ambito: 'contenido',
      nombreOriginal: 'datos privados.pdf',
      mime: 'application/pdf',
      contenido: Readable.from([
        contenido.subarray(0, 8),
        contenido.subarray(8),
      ]),
    });
    expect(archivo.clave).toMatch(
      /^contenido\/\d{4}-\d{2}\/[0-9a-f-]{36}\.pdf$/,
    );
    expect(archivo.bytes).toBe(contenido.length);
    expect(archivo.checksum).toBe(
      createHash('sha256').update(contenido).digest('hex'),
    );
    await expect(buffer(await almacen.leer(archivo.clave))).resolves.toEqual(
      contenido,
    );
    await almacen.eliminar(archivo.clave);
    await expect(almacen.leer(archivo.clave)).rejects.toMatchObject({
      codigo: 'NO_ENCONTRADO',
    });
  });

  it.each([
    '',
    '..',
    '../fuera',
    'contenido/../../fuera',
    'C:\\secreto',
    '/absoluta',
    'contenido\\archivo',
  ])('bloquea la clave fuera del almacén %s', async (clave) => {
    await expect(almacen.leer(clave)).rejects.toMatchObject({
      codigo: 'NO_ENCONTRADO',
    });
    await expect(almacen.eliminar(clave)).rejects.toMatchObject({
      codigo: 'NO_ENCONTRADO',
    });
  });

  it('borra el temporal tras una interrupción sin confirmar un archivo parcial', async () => {
    const contenido = Readable.from(
      (async function* () {
        yield Buffer.from('%PDF-1.7');
        await Promise.resolve();
        throw new Error('subida cortada');
      })(),
    );
    await expect(
      almacen.guardar({
        ambito: 'contenido',
        nombreOriginal: 'tarea.pdf',
        mime: 'application/pdf',
        contenido,
      }),
    ).rejects.toThrow('subida cortada');
    const entradas = await readdir(raiz, {
      recursive: true,
      withFileTypes: true,
    });
    expect(entradas.some((entrada) => entrada.isFile())).toBe(false);
  });
});
