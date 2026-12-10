import { Injectable, Logger } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { UnidadDeTrabajo } from '../database/unidad-de-trabajo';
import { actorActual } from '../common/contexto/contexto-peticion';
import type { EventoDominio } from './evento-dominio';
import { OutboxEvento } from './outbox.entity';

/**
 * Publica eventos: los deja en la bandeja de salida, dentro de la transacción
 * en curso.
 *
 * Lo que aquí *no* pasa es tan importante como lo que pasa: no se notifica a
 * nadie, no se toca Redis y no se llama a ningún otro módulo. Todo eso ocurre
 * después, en el despachador, cuando la transacción ya está confirmada.
 */
@Injectable()
export class Publicador {
  private readonly log = new Logger('Publicador');

  constructor(private readonly uow: UnidadDeTrabajo) {}

  /**
   * Encola uno o varios eventos.
   *
   * Exige transacción abierta: fuera de ella, el evento se confirmaría por su
   * cuenta y podría anunciar un cambio que luego se deshace. Es justo la
   * garantía que da sentido a la bandeja, así que se comprueba en vez de
   * confiar en que quien llama lo recuerde.
   */
  async publicar(...eventos: readonly EventoDominio[]): Promise<void> {
    if (eventos.length === 0) return;

    if (!this.uow.hayTransaccion) {
      throw new Error(
        'Publicador.publicar debe llamarse dentro de UnidadDeTrabajo.ejecutar: ' +
          'fuera de la transacción se pierde la garantía de la bandeja de salida.',
      );
    }

    const filas = eventos.map((e) => {
      const fila = new OutboxEvento();
      fila.id = uuidv7();
      fila.tipo = e.tipo;
      fila.agregadoTipo = e.agregadoTipo;
      fila.agregadoId = e.agregadoId;
      fila.carga = e.carga;
      fila.actorId = e.actorId ?? actorActual();
      fila.ocurridoEn = e.ocurridoEn;
      fila.publicadoEn = null;
      fila.intentos = 0;
      fila.reintentarEn = null;
      return fila;
    });

    /* El tipo de `insert` descompone las columnas jsonb campo a campo y no
       admite un `Record` abierto. La fila ya está construida y tipada arriba;
       la conversión solo salva esa limitación de TypeORM. */
    await this.uow.gestor
      .getRepository(OutboxEvento)
      .insert(filas as unknown as QueryDeepPartialEntity<OutboxEvento>[]);
    this.log.debug(
      `${filas.length} evento(s) en bandeja: ${eventos.map((e) => e.tipo).join(', ')}`,
    );
  }
}
