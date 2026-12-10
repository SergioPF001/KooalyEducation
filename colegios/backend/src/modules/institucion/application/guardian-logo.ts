import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede ver el logo del colegio: cualquiera del colegio.
 *
 * Es lo único público de verdad dentro de la institución —sale en cada
 * libreta y en el menú—, así que la condición es solo que el archivo sea el
 * logo vigente de la institución de quien lo pide.
 */
@Injectable()
@GuardaArchivos()
export class GuardianLogoInstitucional implements GuardianDeArchivos {
  readonly nombre = 'logo institucional';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM instituciones
        WHERE id = $1 AND eliminado_en IS NULL
          AND (logo_archivo_id = $2 OR logo_oscuro_archivo_id = $2)`,
      [actor.institucionId, archivoId],
    );
    return filas.length > 0;
  }
}
