import { Inject, Injectable } from '@nestjs/common';
import { GuardaArchivos } from '../../archivos/domain/guardian-archivos';
import type { GuardianDeArchivos } from '../../archivos/domain/guardian-archivos';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Quién puede abrir el adjunto de un mensaje: quien está en la conversación.
 *
 * Una sola consulta que va del archivo al participante. Se resuelve en la base
 * y no trayendo el mensaje y luego los participantes, porque esto se llama en
 * cada miniatura de cada adjunto de un hilo abierto.
 *
 * `salio_en` no se mira: quien dejó un grupo conserva el historial de lo que
 * se dijo mientras estaba, y eso incluye lo que se adjuntó. Ocultarle solo los
 * archivos dejaría el hilo lleno de huecos.
 */
@Injectable()
@GuardaArchivos()
export class GuardianAdjuntosMensaje implements GuardianDeArchivos {
  readonly nombre = 'adjuntos de mensajería';

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async puedeVer(archivoId: string, actor: Actor): Promise<boolean> {
    const filas = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM mensaje_adjuntos ma
         JOIN mensajes m ON m.id = ma.mensaje_id
         JOIN conversacion_participantes cp
           ON cp.conversacion_id = m.conversacion_id
          AND cp.usuario_id = $2
          AND cp.eliminado_en IS NULL
        WHERE ma.archivo_id = $1
          AND ma.eliminado_en IS NULL
        LIMIT 1`,
      [archivoId, actor.usuarioId],
    );

    return filas.length > 0;
  }
}
