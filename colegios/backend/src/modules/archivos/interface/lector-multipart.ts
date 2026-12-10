import busboy from 'busboy';
import type { Request } from 'express';
import { Readable } from 'node:stream';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';

/**
 * Lee una subida `multipart/form-data` sin acumularla en memoria.
 *
 * Alternativa considerada y descartada: el `FileInterceptor` de Nest con el
 * almacenamiento en memoria de multer. Es menos código, pero entrega un
 * `Buffer`, y treinta alumnos subiendo su entrega de veinte megas a la vez
 * —que es exactamente lo que pasa el día del plazo— son seiscientos megas de
 * montón de Node. Aquí el archivo va del socket al disco por el flujo y el
 * proceso solo sostiene el trozo que tiene entre manos.
 *
 * El precio es tener que resolver la promesa en el primer archivo y ceder el
 * flujo a quien llame: mientras el consumidor no lo vacíe, busboy se queda
 * esperando. Por eso el controlador debe pasar `contenido` al almacén cuanto
 * antes y no hacer nada lento entre medias.
 */

export interface SubidaEntrante {
  nombreOriginal: string;
  mime: string;
  contenido: Readable;
  /** Lo que declaró el navegador. Informativo: lo que manda es lo escrito. */
  bytesDeclarados: number;
  /** Campos de texto que acompañaban al archivo. */
  campos: Record<string, string>;
  /**
   * Tira lo que quede por llegar.
   *
   * Hay que llamarlo si se rechaza la subida antes de leerla: un flujo que
   * nadie vacía deja al navegador esperando a que le acepten el cuerpo hasta
   * que venza el tiempo, y el usuario ve una petición colgada en lugar del
   * error que ya tenemos decidido.
   */
  descartar: () => void;
}

/** Un solo archivo por petición; los adjuntos múltiples se suben uno a uno. */
export function leerSubida(
  req: Request,
  limites: { bytesMaximos: number },
): Promise<SubidaEntrante> {
  return new Promise<SubidaEntrante>((resolver, rechazar) => {
    let lector: busboy.Busboy;
    try {
      lector = busboy({
        headers: req.headers,
        limits: {
          files: 1,
          fields: 0,
          parts: 2,
          fieldSize: 1024,
          // Busboy corta al alcanzar el límite. Un byte extra permite el
          // tamaño exacto; flujoValidado rechaza el primer byte de más.
          fileSize: limites.bytesMaximos + 1,
        },
      });
    } catch {
      /* Sin cabecera de multipart, o con un límite mal formado. */
      rechazar(new ReglaViolada('La petición no es una subida de archivo'));
      return;
    }

    let entregado = false;
    let origen: Readable | undefined;
    let fallo: Error | null = null;
    let terminar!: () => void;
    let rechazarFinal!: (error: Error) => void;
    const completo = new Promise<void>((resolve, reject) => {
      terminar = resolve;
      rechazarFinal = reject;
    });
    // El consumidor recibe el error al finalizar el flujo, aunque el parser
    // lo detecte antes de que el almacén empiece a leer.
    void completo.catch(() => undefined);
    const fallar = (error: Error) => {
      if (fallo) return;
      fallo = error;
      rechazarFinal(error);
      rechazar(error);
      origen?.destroy(error);
      req.unpipe(lector);
      req.resume();
    };
    const limiteFormulario = () =>
      fallar(new ReglaViolada('Se admite un único archivo por petición'));
    const abortado = () =>
      fallar(new ReglaViolada('La subida se interrumpió antes de terminar'));

    lector.on('filesLimit', limiteFormulario);
    lector.on('fieldsLimit', limiteFormulario);
    lector.on('partsLimit', limiteFormulario);
    req.once('aborted', abortado);
    req.once('error', fallar);

    lector.on('file', (campo, flujo, info) => {
      origen = flujo;
      // También protege errores ocurridos entre resolver() y consumir el flujo.
      flujo.on('error', fallar);
      if (entregado) {
        flujo.resume();
        limiteFormulario();
        return;
      }
      if (campo !== 'archivo') {
        flujo.resume();
        fallar(
          new ReglaViolada('El archivo debe enviarse en el campo archivo'),
        );
        return;
      }
      entregado = true;

      /*
       * `limit` salta cuando busboy corta el flujo por pasarse del tamaño. Hay
       * que destruir el flujo con un error para que quien lo esté escribiendo
       * falle: si solo se cortara, el archivo quedaría truncado en disco y
       * dado por bueno.
       */
      flujo.on('limit', () => {
        const megas = Math.round(limites.bytesMaximos / 1024 / 1024);
        fallar(new ReglaViolada(`El archivo supera los ${megas} MB`));
      });

      const contenido = Readable.from(
        (async function* () {
          for await (const trozo of flujo) yield trozo as Buffer;
          // No confirmar un primer archivo válido si después llegan partes
          // extra, un cierre multipart malformado o un error del socket.
          await completo;
        })(),
        { objectMode: false },
      );
      contenido.once('close', () => {
        if (!lector.writableFinished) {
          req.unpipe(lector);
          req.resume();
        }
      });

      resolver({
        nombreOriginal: info.filename || 'archivo',
        mime: info.mimeType || 'application/octet-stream',
        contenido,
        // Content-Length mide el formulario, no el archivo. El tamaño real
        // se comprueba durante la lectura y de nuevo antes de persistir.
        bytesDeclarados: 0,
        campos: {},
        descartar: () => {
          contenido.destroy();
          flujo.destroy();
          req.unpipe(lector);
          req.resume();
        },
      });
    });

    lector.on('error', () =>
      fallar(
        new ReglaViolada(
          'El formulario de archivo está incompleto o malformado',
        ),
      ),
    );

    lector.on('close', () => {
      req.removeListener('aborted', abortado);
      req.removeListener('error', fallar);
      /* Se cerró sin que llegara ningún archivo: el formulario venía vacío. */
      if (!entregado) fallar(new ReglaViolada('No llegó ningún archivo'));
      if (!fallo) terminar();
    });

    req.pipe(lector);
  });
}
