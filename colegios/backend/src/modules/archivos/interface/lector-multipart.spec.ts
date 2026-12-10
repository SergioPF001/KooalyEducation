import { PassThrough } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import type { Request } from 'express';
import { leerSubida } from './lector-multipart';

function preparar(cuerpo: Buffer, bytesMaximos = 1024) {
  const req = Object.assign(new PassThrough(), {
    headers: {
      'content-type': 'multipart/form-data; boundary=prueba',
      'content-length': String(cuerpo.length),
    },
  });
  const lectura = leerSubida(req as unknown as Request, { bytesMaximos });
  req.end(cuerpo);
  return lectura;
}

function parte(contenido: string) {
  return `--prueba\r\nContent-Disposition: form-data; name="archivo"; filename="tarea.pdf"\r\nContent-Type: application/pdf\r\n\r\n${contenido}\r\n`;
}

describe('lector multipart', () => {
  it('acepta el archivo exacto al límite sin confundir el tamaño del formulario', async () => {
    const contenido = '%PDF-1.7';
    const subida = await preparar(
      Buffer.from(parte(contenido) + '--prueba--\r\n'),
      contenido.length,
    );
    await expect(buffer(subida.contenido)).resolves.toEqual(
      Buffer.from(contenido),
    );
    expect(subida.bytesDeclarados).toBe(0);
  });

  it('rechaza un formulario con dos archivos aunque el primero sea válido', async () => {
    const subida = await preparar(
      Buffer.from(parte('%PDF-1.7') + parte('%PDF-1.7') + '--prueba--\r\n'),
    );
    await expect(buffer(subida.contenido)).rejects.toThrow('único archivo');
  });

  it('propaga el límite antes de guardar un archivo truncado', async () => {
    const subida = await preparar(
      Buffer.from(parte('%PDF-1.7 con más contenido') + '--prueba--\r\n'),
      8,
    );
    await expect(buffer(subida.contenido)).rejects.toThrow('supera');
  });

  it('rechaza cierres multipart incompletos', async () => {
    const subida = await preparar(Buffer.from(parte('%PDF-1.7')));
    await expect(buffer(subida.contenido)).rejects.toThrow();
  });
});
