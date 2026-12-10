import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { MensajeriaService } from './mensajeria.service';

/**
 * Quién puede ver la foto de perfil de alguien desde la mensajería.
 *
 * Dos caminos, los mismos por los que la pantalla la muestra:
 *
 *  · comparten una conversación —la directa o un grupo de aula—: la foto va
 *    en la lista, en la cabecera y junto a cada mensaje;
 *  · es uno de sus contactos, a quien todavía no le escribió: la foto va en
 *    el buscador de cuentas. Quién es contacto de quién lo decide
 *    `contactosDe`, el mismo filtro por rol que arma ese buscador.
 *
 * Así una foto privada no se abre a todo el colegio: se ve donde ya se ve el
 * nombre. Igual que con los adjuntos, `salio_en` no se mira: quien dejó un
 * grupo conserva el historial con sus caras.
 */
@Injectable()
@GuardaArchivos()
export class GuardianAvataresChat implements GuardianDeArchivos {
  readonly nombre = 'avatares de la mensajería';

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly mensajeria: MensajeriaService,
  ) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    const ruta = `/archivos/${archivoId}`;

    const filas = await this.bd.consultar<{ comparten: boolean }>(
      `SELECT EXISTS (
                SELECT 1
                  FROM conversacion_participantes suyo
                  JOIN conversacion_participantes mio
                    ON mio.conversacion_id = suyo.conversacion_id
                   AND mio.usuario_id = $2
                   AND mio.eliminado_en IS NULL
                  JOIN conversaciones c
                    ON c.id = suyo.conversacion_id AND c.eliminado_en IS NULL
                 WHERE suyo.usuario_id = u.id AND suyo.eliminado_en IS NULL
              ) AS comparten
         FROM usuarios u
        WHERE u.avatar_url = $1 AND u.eliminado_en IS NULL
        LIMIT 1`,
      [ruta, actor.usuarioId],
    );

    /* Sin fila no es la foto de nadie: es otro tipo de archivo, y la lista de
       contactos —la consulta cara— no hace falta. */
    const fila = filas[0];
    if (!fila) return false;
    if (fila.comparten) return true;

    const contactos = await this.mensajeria.contactosDe(actor);
    return contactos.some((c) => c.avatarUrl === ruta);
  }
}
