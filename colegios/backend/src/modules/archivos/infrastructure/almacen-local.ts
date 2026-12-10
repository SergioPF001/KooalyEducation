import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, realpath, rename, rm, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import { Injectable, Logger } from '@nestjs/common';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import type {
  AlmacenArchivos,
  ArchivoGuardado,
  DatosParaGuardar,
} from '../domain/almacen';
import type { Tramo } from '../domain/rango';
import { contieneControles } from '../domain/seguridad-contenedores';

/**
 * Almacén en una carpeta del disco.
 *
 * Es el adaptador provisional mientras no haya un proveedor de objetos. Sirve
 * para desarrollo y para una instalación en un solo servidor; con varias
 * instancias detrás de un balanceador deja de valer, porque cada una vería su
 * propio disco. Cuando llegue ese día se escribe `AlmacenS3` contra el mismo
 * puerto y no cambia nada más.
 *
 * Tres decisiones que conviene tener presentes:
 *
 *  · **La clave la genera el almacén**, nunca el cliente. Aceptar un nombre de
 *    archivo del navegador como ruta es la vía directa a escribir fuera de la
 *    carpeta con un `../../`. Aquí el nombre original se guarda en la base y
 *    la ruta del disco se arma con un UUID.
 *
 *  · **Se escribe a un temporal y se renombra al final.** Si la conexión se
 *    corta a mitad, lo que queda es un `.parcial` que nadie referencia, y no
 *    un archivo a medias en su sitio definitivo con su fila ya creada.
 *
 *  · **El checksum se calcula al vuelo**, mientras el flujo pasa, y no releyendo
 *    el archivo después: releer duplica la E/S por cada subida.
 */
@Injectable()
export class AlmacenLocal implements AlmacenArchivos {
  private readonly log = new Logger('AlmacenLocal');

  readonly bucket = 'local';

  constructor(private readonly raiz: string) {}

  async guardar(datos: DatosParaGuardar): Promise<ArchivoGuardado> {
    const clave = this.nuevaClave(datos.ambito, datos.nombreOriginal);
    const destino = this.rutaDe(clave);
    const temporal = `${destino}.parcial`;

    await mkdir(dirname(destino), { recursive: true, mode: 0o700 });
    await this.exigirRutaFisica(dirname(destino), clave);

    const hash = createHash('sha256');
    let bytes = 0;

    datos.contenido.on('data', (trozo: Buffer) => {
      hash.update(trozo);
      bytes += trozo.length;
    });

    try {
      await pipeline(
        datos.contenido,
        createWriteStream(temporal, { flags: 'wx', mode: 0o600 }),
      );
      await rename(temporal, destino);
    } catch (error) {
      /* Se retira el temporal para no dejar basura: el flujo falló, así que no
         hay nada que conservar. */
      await rm(temporal, { force: true });
      throw error;
    }

    this.log.debug(`Guardado ${clave} (${bytes} bytes)`);

    return { bucket: this.bucket, clave, bytes, checksum: hash.digest('hex') };
  }

  async leer(clave: string, tramo?: Tramo): Promise<Readable> {
    const ruta = this.rutaDe(clave);
    try {
      await this.exigirRutaFisica(ruta, clave);
      if (!(await stat(ruta)).isFile())
        throw new NoEncontrado('el archivo', clave);
    } catch {
      /* Falta en disco aunque la fila exista: pasa si alguien limpió la
         carpeta a mano. Es «no encontrado», no un error interno. */
      throw new NoEncontrado('el archivo', clave);
    }
    /* `start` y `end` de Node incluyen los dos extremos, igual que `Range`. */
    return createReadStream(
      ruta,
      tramo ? { start: tramo.inicio, end: tramo.fin } : undefined,
    );
  }

  async eliminar(clave: string): Promise<void> {
    const ruta = this.rutaDe(clave);
    try {
      await this.exigirRutaFisica(dirname(ruta), clave);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    await rm(ruta, { force: true });
  }

  /**
   * El disco no firma URLs.
   *
   * Devolver `null` y no lanzar es deliberado: la ausencia de esta capacidad
   * es una característica del almacén, no un fallo, y quien llama ya sabe
   * servir el flujo por su cuenta.
   */
  urlFirmada(): Promise<string | null> {
    return Promise.resolve(null);
  }

  /**
   * Ruta absoluta de una clave, comprobando que no se salga de la raíz.
   *
   * Las claves las generamos nosotros, así que esto no debería poder fallar.
   * Está igual porque una comprobación de contención cuesta microsegundos y
   * lo que evita —escribir o leer fuera de la carpeta— no tiene vuelta atrás.
   */
  private rutaDe(clave: string): string {
    if (
      !clave ||
      /[\\:]/.test(clave) ||
      contieneControles(clave) ||
      clave.split('/').some((p) => p === '.' || p === '..' || p === '')
    ) {
      throw new NoEncontrado('el archivo', clave);
    }
    const ruta = resolve(this.raiz, clave);
    const raizAbsoluta = resolve(this.raiz);

    if (!ruta.startsWith(raizAbsoluta + sep)) {
      throw new NoEncontrado('el archivo', clave);
    }
    return ruta;
  }

  private async exigirRutaFisica(ruta: string, clave: string): Promise<void> {
    const [raizReal, rutaReal] = await Promise.all([
      realpath(this.raiz),
      realpath(ruta),
    ]);
    if (rutaReal !== raizReal && !rutaReal.startsWith(raizReal + sep)) {
      throw new NoEncontrado('el archivo', clave);
    }
  }

  /**
   * Clave nueva: ámbito, fecha y un UUID.
   *
   * Por fecha para que la carpeta no acabe con cien mil entradas planas —los
   * sistemas de archivos se degradan y un `ls` deja de ser usable—. La
   * extensión se conserva porque es lo que hace que el navegador abra un PDF
   * en el visor en vez de descargarlo sin más.
   */
  private nuevaClave(ambito: string, nombreOriginal: string): string {
    const hoy = new Date();
    const mes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    const extension = extname(nombreOriginal).toLowerCase().slice(0, 10);

    return join(
      this.saneado(ambito),
      mes,
      `${randomUUID()}${extension}`,
    ).replace(/\\/g, '/');
  }

  /** Solo lo que puede formar parte de una carpeta sin sorpresas. */
  private saneado(texto: string): string {
    return texto.replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'varios';
  }
}
