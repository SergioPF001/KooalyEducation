import { Readable } from 'node:stream';
import type { PoliticaArchivos } from '../domain/politica-archivos';
import { MAXIMO_COLA_ARCHIVO } from '../domain/seguridad-contenedores';

/**
 * Conserva la firma y una cola acotada del directorio ZIP/Office. Valida los
 * bytes recibidos incluso fuera de multipart. El iterador propaga errores y
 * cancelación del origen hasta el almacén, que retira el temporal.
 */
export function flujoValidado(
  contenido: Readable,
  politica: PoliticaArchivos,
  datos: { ambito: string; nombreOriginal: string; mime: string },
): Readable {
  const cabecera: Buffer[] = [];
  // Office/ZIP necesitan contrastar su estructura interna, no solo una firma.
  // La memoria permanece acotada por el límite duro del ámbito.
  const esContenedor = /\.(?:zip|docx?|xlsx?|pptx?)$/i.test(
    datos.nombreOriginal,
  );
  const limiteCabecera = esContenedor
    ? politica.bytesMaximosDe(datos.ambito)
    : 32;
  let bytesDeCabecera = 0;
  let cola = Buffer.alloc(0);
  let bytes = 0;
  return Readable.from(
    (async function* () {
      for await (const parte of contenido) {
        const trozo = Buffer.isBuffer(parte)
          ? parte
          : Buffer.from(parte as Uint8Array);
        bytes += trozo.length;
        politica.exigirTamano(bytes, datos.ambito);
        if (bytesDeCabecera < limiteCabecera) {
          const faltan = limiteCabecera - bytesDeCabecera;
          const parte = trozo.subarray(0, faltan);
          cabecera.push(parte);
          bytesDeCabecera += parte.length;
        }
        cola = Buffer.concat([
          cola,
          trozo.subarray(-MAXIMO_COLA_ARCHIVO),
        ]).subarray(-MAXIMO_COLA_ARCHIVO);
        yield trozo;
      }
      politica.exigirContenido(
        datos.ambito,
        datos.nombreOriginal,
        datos.mime,
        Buffer.concat(cabecera),
        cola,
        bytes,
      );
    })(),
    { objectMode: false },
  );
}
