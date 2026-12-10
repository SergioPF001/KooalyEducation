import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede ver la imagen de un anuncio de la cartelera: cualquiera del
 * colegio. Es un cartel: se publica para que lo vean todos los de su portal.
 */
@Injectable()
@GuardaArchivos()
export class GuardianImagenCartelera implements GuardianDeArchivos {
  readonly nombre = 'imagen de la cartelera';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno FROM anuncios_portal
        WHERE imagen_archivo_id = $1 AND institucion_id = $2 AND eliminado_en IS NULL
        LIMIT 1`,
      [archivoId, actor.institucionId],
    );
    return filas.length > 0;
  }
}
