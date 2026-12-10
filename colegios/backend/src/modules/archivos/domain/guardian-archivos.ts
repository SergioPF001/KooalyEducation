import { SetMetadata } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';

/**
 * Quién puede ver un archivo.
 *
 * El módulo de archivos guarda bytes; no sabe —ni debe— si el PDF es el
 * adjunto de una conversación, la entrega de un alumno o el material de una
 * unidad. Pero alguien tiene que responder a «¿este actor puede abrirlo?», y
 * la respuesta depende justamente de eso.
 *
 * La alternativa sería fiarse de que quien tiene el identificador es porque se
 * lo dimos nosotros. No vale: los identificadores son UUID v7, que llevan el
 * instante en los bits altos, y un alumno que sube un archivo conoce un
 * identificador contiguo a los de todos los demás de ese minuto.
 *
 * Así que cada módulo que enlaza archivos declara un guardián y responde por
 * los suyos. `archivos` los descubre al arrancar —igual que el despachador
 * descubre los consumidores de eventos— y pregunta a todos hasta que uno diga
 * que sí. Ninguno conoce a los demás y `archivos` no importa a nadie.
 */

export const GUARDIAN_ARCHIVOS = 'archivos:guardian';

/** Marca una clase como guardián. Basta declararla como proveedor del módulo. */
export const GuardaArchivos = (): ClassDecorator =>
  SetMetadata(GUARDIAN_ARCHIVOS, true);

export interface GuardianDeArchivos {
  /** Para el registro: sale en los avisos si la clase no cumple el contrato. */
  readonly nombre: string;

  /**
   * ¿Puede este actor ver este archivo?
   *
   * `false` significa «yo no sé de este archivo», no «prohibido»: otro
   * guardián puede conocerlo. La negativa solo es definitiva cuando todos han
   * dicho que no.
   */
  puedeVer(archivoId: string, actor: Actor): Promise<boolean>;
}
