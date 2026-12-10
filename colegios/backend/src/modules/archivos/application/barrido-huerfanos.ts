import { Inject, Injectable, Logger } from '@nestjs/common';
import { ALMACEN_ARCHIVOS, type AlmacenArchivos } from '../domain/almacen';
import { Archivo } from '../infrastructure/entities/archivo.entity';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/**
 * Recoge lo que quedó suelto en el almacén.
 *
 * Subir escribe primero el contenido y después la fila, de modo que un fallo
 * entre las dos cosas deja contenido que nadie referencia. Es la compensación
 * correcta —lo contrario sería una fila que promete un archivo inexistente—,
 * pero alguien tiene que pasar a recogerlo.
 *
 * Hay dos clases de basura y se tratan distinto:
 *
 *  · **Filas borradas**: el archivo se retiró y su fila está en borrado
 *    lógico. Pasado el plazo de gracia se borra el contenido, porque ya nadie
 *    va a restaurarlo.
 *
 *  · **Contenido sin fila**: no hay registro de él. No se puede encontrar
 *    desde la base, así que se recorre el almacén y se comprueba cada clave.
 *    Solo es posible con el adaptador de disco; con S3 lo hace una regla de
 *    ciclo de vida del bucket, que es más barata que recorrerlo desde aquí.
 *
 * No corre solo: se invoca desde `npm run archivos:barrer`. Un borrado
 * automático de archivos de alumnos es de las cosas que uno quiere disparar a
 * mano, mirando antes qué se va a llevar.
 */
@Injectable()
export class BarridoHuerfanos {
  private readonly log = new Logger('BarridoArchivos');

  /** Días que se conserva el contenido de un archivo ya retirado. */
  private static readonly DIAS_DE_GRACIA = 30;

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    @Inject(ALMACEN_ARCHIVOS) private readonly almacen: AlmacenArchivos,
  ) {}

  /**
   * Borra el contenido de los archivos retirados hace más de un mes.
   *
   * En dos pasos y no en uno: primero se borra del almacén y solo después se
   * quita la fila. Si se hiciera al revés y el borrado del almacén fallara, la
   * fila ya no estaría y el contenido quedaría irrecuperable de la lista.
   */
  async limpiarRetirados(soloContar = false): Promise<number> {
    const filas = await this.bd.consultar<{ id: string; clave: string }>(
      `SELECT id, clave FROM archivos
        WHERE eliminado_en IS NOT NULL
          AND eliminado_en < now() - ($1 || ' days')::interval
        ORDER BY eliminado_en
        LIMIT 500`,
      [BarridoHuerfanos.DIAS_DE_GRACIA],
    );

    if (soloContar) return filas.length;

    for (const fila of filas) {
      await this.almacen.eliminar(fila.clave);
      await this.uow.repositorio(Archivo).delete({ id: fila.id });
      this.log.log(`Retirado del almacén: ${fila.clave}`);
    }

    return filas.length;
  }

  /**
   * Las claves del almacén que ninguna fila referencia.
   *
   * Devuelve la lista en vez de borrarla: quien invoca decide, y así se puede
   * ver qué se va a llevar antes de llevárselo.
   */
  async clavesSinFila(claves: readonly string[]): Promise<string[]> {
    if (claves.length === 0) return [];

    const conocidas = await this.bd.consultar<{ clave: string }>(
      `SELECT clave FROM archivos WHERE clave = ANY($1)`,
      [[...claves]],
    );

    const registradas = new Set(conocidas.map((f) => f.clave));
    return claves.filter((c) => !registradas.has(c));
  }
}
