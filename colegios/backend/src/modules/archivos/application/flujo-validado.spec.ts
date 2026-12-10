import { PassThrough, Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import type { AppConfig } from '../../../shared/config/config.module';
import { PoliticaArchivos } from '../domain/politica-archivos';
import { flujoValidado } from './flujo-validado';

describe('flujo validado', () => {
  const datos = {
    ambito: 'contenido',
    nombreOriginal: 'tarea.pdf',
    mime: 'application/pdf',
  };
  const politica = new PoliticaArchivos({
    get: () => 1024,
  } as unknown as AppConfig);

  it('preserva bytes y reconoce una firma repartida en varios trozos', async () => {
    const contenido = Buffer.from('%PDF-1.7\nmaterial del curso\n%%EOF');
    const flujo = Readable.from([
      contenido.subarray(0, 2),
      contenido.subarray(2, 4),
      contenido.subarray(4),
    ]);
    await expect(
      buffer(flujoValidado(flujo, politica, datos)),
    ).resolves.toEqual(contenido);
  });

  it('rechaza el primer trozo que excede el tope sin confiar en Content-Length', async () => {
    const flujo = Readable.from([Buffer.from('%PDF-1.7'), Buffer.alloc(1024)]);
    await expect(buffer(flujoValidado(flujo, politica, datos))).rejects.toThrow(
      'supera',
    );
  });

  it('propaga el error del socket para que el almacén no confirme el temporal', async () => {
    const origen = new PassThrough();
    const resultado = buffer(flujoValidado(origen, politica, datos));
    origen.write('%PDF-1.7');
    origen.destroy(new Error('conexión interrumpida'));
    await expect(resultado).rejects.toThrow('conexión interrumpida');
  });

  it('no admite archivos vacíos', async () => {
    await expect(
      buffer(flujoValidado(Readable.from([]), politica, datos)),
    ).rejects.toThrow('vacío');
  });
});
