import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { ActorActual } from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ArchivosService,
  type ArchivoResumen,
} from '../application/archivos.service';
import { PoliticaArchivos, AMBITOS } from '../domain/politica-archivos';
import { leerSubida } from './lector-multipart';

/**
 * Subida, descarga y baja de archivos.
 *
 * Un único sitio por donde pasan todos los adjuntos —mensajería, entregas,
 * material de curso— en vez de un endpoint de subida por módulo. Mensajería no
 * tiene por qué saber nada de discos ni de tipos MIME: guarda el identificador
 * que le devuelve esto.
 *
 * El ámbito va en la ruta y no en un campo del formulario a propósito: con
 * `multipart` los campos llegan en el orden en que el cliente los escribió, y
 * hace falta saber el ámbito *antes* de empezar a recibir el archivo para
 * poder rechazarlo sin haberlo escrito.
 */
@ApiTags('Archivos')
@Controller('archivos')
export class ArchivosController {
  constructor(
    private readonly archivos: ArchivosService,
    private readonly politica: PoliticaArchivos,
  ) {}

  @Post(':ambito')
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'ambito', enum: AMBITOS })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { archivo: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Sube un archivo y devuelve su identificador' })
  async subir(
    @ActorActual() actor: Actor,
    @Param('ambito') ambito: string,
    @Req() req: Request,
  ): Promise<ArchivoResumen> {
    const subida = await leerSubida(req, {
      bytesMaximos: this.politica.bytesMaximosDe(ambito),
    });

    try {
      /* Primero la política, con el flujo todavía sin tocar: si el tipo no se
         admite, el archivo no llega a escribirse. */
      this.politica.exigirAdmisible(ambito, subida.mime, 0);
      this.politica.exigirNombre(subida.nombreOriginal);
    } catch (problema) {
      subida.descartar();
      throw problema;
    }

    try {
      return await this.archivos.subir(
        {
          ambito,
          nombreOriginal: subida.nombreOriginal,
          mime: subida.mime,
          bytes: subida.bytesDeclarados,
          contenido: subida.contenido,
        },
        actor,
      );
    } catch (problema) {
      subida.descartar();
      throw problema;
    }
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Descarga el contenido de un archivo, entero o por tramos',
  })
  async descargar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('range') rango: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const servible = await this.archivos.paraServir(id, actor, rango);

    if (servible.tipo === 'redireccion') {
      /* Con un proveedor de objetos el contenido no pasa por Node: se manda al
         navegador a por él con una URL que caduca. */
      res.redirect(HttpStatus.FOUND, servible.url);
      return;
    }

    const { archivo } = servible;
    const total = Number(archivo.bytes);

    /* Se anuncia también en la respuesta entera: es lo que le dice a quien
       descarga que puede pedir el resto por tramos. */
    res.setHeader('Accept-Ranges', 'bytes');

    if (servible.tipo === 'fuera-de-rango') {
      res.setHeader('Content-Range', `bytes */${total}`);
      res.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE).end();
      return;
    }

    const { contenido, tramo } = servible;

    res.setHeader('Content-Type', archivo.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (tramo) {
      res.status(HttpStatus.PARTIAL_CONTENT);
      res.setHeader(
        'Content-Range',
        `bytes ${tramo.inicio}-${tramo.fin}/${total}`,
      );
      res.setHeader('Content-Length', tramo.fin - tramo.inicio + 1);
    } else {
      res.setHeader('Content-Length', total);
    }
    /*
     * `inline` para que el navegador enseñe la imagen o el PDF en vez de
     * bajarlo; el nombre va entre comillas y también codificado, porque los
     * nombres de aquí llevan tildes y eñes y la forma sin codificar no admite
     * caracteres fuera de ASCII.
     */
    const disposicion = archivo.mime.startsWith('image/')
      ? 'inline'
      : 'attachment';
    const nombre = Array.from(archivo.nombreOriginal)
      .filter(
        (letra) => letra.charCodeAt(0) >= 32 && letra.charCodeAt(0) !== 127,
      )
      .join('')
      .slice(0, 260);
    res.setHeader(
      'Content-Disposition',
      `${disposicion}; filename="${nombre.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; ` +
        `filename*=UTF-8''${encodeURIComponent(nombre)}`,
    );
    /* La autorización puede cambiar por una baja de matrícula o de tutela.
       Una respuesta nueva debe volver a comprobarla, incluso con el mismo ID. */
    res.setHeader('Cache-Control', 'private, no-store');

    /*
     * `pipeline` y no `contenido.pipe(res)`: si el cliente corta la descarga a
     * la mitad —cerrar la pestaña basta—, `pipe` deja el descriptor del
     * archivo abierto. Unos cuantos de esos y el proceso se queda sin
     * descriptores.
     */
    await pipeline(contenido, res);
  }

  @Get(':id/ficha')
  @ApiOperation({ summary: 'Metadatos del archivo, sin el contenido' })
  ficha(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ArchivoResumen> {
    return this.archivos.fichaDe(id, actor);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quita un archivo; solo quien lo subió' })
  eliminar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.archivos.eliminar(id, actor);
  }
}
