import { Injectable } from '@nestjs/common';
import { colegioEnContexto, tocaTablaAislada } from './aislamiento-colegio';
import type { BaseDeDatos } from './base-de-datos';
import { UnidadDeTrabajo } from './unidad-de-trabajo';

/**
 * El puerto `BaseDeDatos`, hablando con Postgres a través de TypeORM.
 *
 * Es el único sitio del sistema —junto con la unidad de trabajo— que sabe
 * qué ORM hay debajo. Todo lo demás recibe la interfaz.
 *
 * ── La decisión que lo justifica ────────────────────────────
 *
 * Va por `uow.gestor` y no por `dataSource.query()`. La diferencia no es de
 * estilo: `dataSource.query()` pide una conexión cualquiera del pool, de modo
 * que un `UPDATE` en crudo escrito dentro de un `uow.ejecutar(...)` se
 * confirmaba solo, fuera de la transacción que lo envolvía. Si algo fallaba
 * después, esa escritura se quedaba puesta.
 *
 * `uow.gestor` devuelve el gestor de la transacción en curso cuando la hay y
 * el de la conexión cuando no, así que el SQL cae siempre donde corresponde
 * sin que nadie tenga que acordarse.
 */
@Injectable()
export class BaseDeDatosPostgres implements BaseDeDatos {
  constructor(private readonly uow: UnidadDeTrabajo) {}

  async consultar<F extends object>(
    sql: string,
    parametros: unknown[] = [],
  ): Promise<F[]> {
    return this.conColegio(sql, () =>
      this.uow.gestor.query<F[]>(sql, parametros),
    );
  }

  async uno<F extends object>(
    sql: string,
    parametros: unknown[] = [],
  ): Promise<F | null> {
    const filas = await this.consultar<F>(sql, parametros);
    return filas[0] ?? null;
  }

  async ejecutar(sql: string, parametros: unknown[] = []): Promise<number> {
    /*
     * TypeORM no devuelve el recuento de forma uniforme, y esta es la rareza
     * que el puerto existe para tapar:
     *
     *  · `UPDATE`/`DELETE` sin `RETURNING` vuelven como `[[], 3]` —las filas
     *    devueltas, que son ninguna, y cuántas se tocaron—;
     *  · con `RETURNING`, y los `INSERT`, vuelven como el array de filas.
     *
     * Las dos formas son arrays, así que se distinguen por el contenido: solo
     * la primera lleva un número en la segunda posición. Una fila nunca lo es
     * —son objetos—, de modo que no hay confusión posible.
     */
    const resultado: unknown = await this.conColegio(sql, () =>
      this.uow.gestor.query(sql, parametros),
    );

    if (!Array.isArray(resultado)) return 0;
    if (resultado.length === 2 && typeof resultado[1] === 'number') {
      return resultado[1];
    }
    return resultado.length;
  }

  /**
   * Lleva el colegio de la petición hasta la RLS.
   *
   * Dentro de una transacción ya lo fijó `UnidadDeTrabajo` al abrirla. Fuera,
   * una sentencia suelta no tiene dónde guardarlo —el valor es local a la
   * transacción—, así que se envuelve en una propia. Solo cuando hace falta:
   * con un usuario de por medio y una tabla aislada en el SQL.
   */
  private conColegio<T>(sql: string, fn: () => Promise<T>): Promise<T> {
    if (
      this.uow.hayTransaccion ||
      !colegioEnContexto() ||
      !tocaTablaAislada(sql)
    ) {
      return fn();
    }
    return this.uow.ejecutar(() => fn());
  }
}
