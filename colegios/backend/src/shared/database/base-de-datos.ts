/**
 * El puerto de la base de datos.
 *
 * Un caso de uso necesita *preguntar* y *escribir*; no necesita saber que
 * detrás hay TypeORM, ni un pool de `pg`, ni Postgres. Esta interfaz es todo
 * lo que ve, y lo que recibe por el constructor es esto y no una clase
 * concreta:
 *
 *     constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}
 *
 * ── Por qué importa aquí y no es ceremonia ──────────────────
 *
 *  · **Se puede probar sin base.** Antes, tocar un servicio exigía levantar
 *    Postgres: `DataSource` es una clase, no un contrato, y fingirla obliga a
 *    fingir el ORM entero. Con el puerto, una prueba pasa un objeto con tres
 *    métodos y ya está.
 *
 *  · **La transacción deja de ser opcional.** `dataSource.query()` toma una
 *    conexión cualquiera del pool, así que el SQL en crudo escrito dentro de
 *    una transacción abierta se confirmaba por su cuenta, fuera de ella. El
 *    adaptador pasa siempre por la unidad de trabajo, de modo que el SQL cae
 *    dentro de la transacción en curso si la hay. Es la clase de fallo que no
 *    se ve hasta que algo se revierte a medias.
 *
 *  · **El motor queda en un solo sitio.** Cambiarlo —o meter una réplica de
 *    solo lectura para los informes, que es lo que pedirá este sistema antes
 *    que nada— se hace escribiendo otro adaptador, sin tocar los treinta
 *    servicios que consultan.
 *
 * ── Dónde está la frontera, de verdad ───────────────────────
 *
 * Este puerto cubre el SQL, que es la mayoría de lo que hace el sistema. Las
 * entidades siguen siendo de TypeORM y los repositorios se piden por
 * `UnidadDeTrabajo.repositorio()`, que es el otro lado de la misma frontera.
 * Fingir que los repositorios también están abstraídos —envolviéndolos en una
 * interfaz propia que reimplemente `find`, `save` y compañía— sería una capa
 * que no engaña a nadie y que hay que mantener. La frontera real son dos
 * archivos: este puerto y la unidad de trabajo.
 */

/** Ficha de inyección. Símbolo y no cadena: no puede chocar con otra. */
export const BASE_DE_DATOS = Symbol('BaseDeDatos');

export interface BaseDeDatos {
  /**
   * Lee filas.
   *
   * Devuelve siempre un array, vacío si no hubo resultados, para que quien
   * llama no tenga que distinguir «no hay» de «no vino nada».
   *
   * Los parámetros van aparte del texto —`$1`, `$2`…— y no interpolados: es
   * lo que impide que un nombre con comilla se convierta en SQL.
   */
  consultar<F extends object>(
    sql: string,
    parametros?: unknown[],
  ): Promise<F[]>;

  /**
   * Lee una fila, o `null`.
   *
   * Para las consultas que ya traen `LIMIT 1` o un agregado, que son media
   * docena: el máximo de una columna, el aula de un alumno, la corrección de
   * una entrega. Antes pedían el array y leían `filas[0]?.campo`, y ese `?.`
   * hay que acordarse de ponerlo cada vez. Aquí el `null` está en el tipo, de
   * modo que el compilador exige tratarlo.
   */
  uno<F extends object>(sql: string, parametros?: unknown[]): Promise<F | null>;

  /**
   * Escribe, y dice cuántas filas tocó.
   *
   * El recuento es lo que permite distinguir «se actualizó» de «no existía»
   * sin una segunda consulta.
   */
  ejecutar(sql: string, parametros?: unknown[]): Promise<number>;
}
