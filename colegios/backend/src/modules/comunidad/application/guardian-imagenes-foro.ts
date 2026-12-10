import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Quién puede ver una imagen pegada en el foro: quien entra al foro del aula
 * donde está el post o la respuesta que la muestra.
 *
 * El foro no guarda tabla de adjuntos: la imagen viaja dentro del cuerpo como
 * `![nombre](archivo:<id>)`, así que se busca ahí. Solo cuenta un cuerpo
 * escrito por quien subió el archivo; sin esa condición bastaría pegar el
 * identificador de la entrega de otro alumno en un post para que toda el aula
 * pudiera abrirla.
 */
@Injectable()
@GuardaArchivos()
export class GuardianImagenesForo implements GuardianDeArchivos {
  readonly nombre = 'imágenes del foro';

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly alcance: AlcanceService,
  ) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    // El identificador entra en un LIKE: nada que no sea un UUID llega ahí.
    if (!UUID.test(archivoId)) return false;

    const filas = await this.bd.consultar<{ aula_id: string }>(
      `SELECT p.aula_id
         FROM foro_posts p
         JOIN archivos a ON a.id = $1 AND a.subido_por = p.autor_id
        WHERE p.eliminado_en IS NULL AND p.cuerpo LIKE $2
       UNION
       SELECT p.aula_id
         FROM foro_respuestas r
         JOIN foro_posts p ON p.id = r.post_id AND p.eliminado_en IS NULL
         JOIN archivos a ON a.id = $1 AND a.subido_por = r.autor_id
        WHERE r.eliminado_en IS NULL AND r.cuerpo LIKE $2`,
      [archivoId, `%(archivo:${archivoId})%`],
    );

    for (const { aula_id } of filas) {
      try {
        await this.alcance.exigirAccesoAula(actor, aula_id);
        return true;
      } catch {
        /* Sin acceso a esta aula; puede que la imagen esté también en otra. */
      }
    }
    return false;
  }
}
