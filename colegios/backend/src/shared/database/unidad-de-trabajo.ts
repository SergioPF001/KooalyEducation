import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import {
  DataSource,
  type EntityManager,
  type EntityTarget,
  type ObjectLiteral,
  type Repository,
} from 'typeorm';
import { colegioEnContexto, fijarColegio } from './aislamiento-colegio';

const almacen = new AsyncLocalStorage<EntityManager>();

/**
 * Unidad de trabajo.
 *
 * Un caso de uso que escribe en varias tablas —y con la bandeja de salida, casi
 * todos lo hacen— tiene que hacerlo en una sola transacción. Si el evento se
 * confirmara aparte del cambio, existiría el aviso de una nota que nunca se
 * guardó.
 *
 * El gestor de la transacción viaja por contexto asíncrono, así que los
 * repositorios lo encuentran solos: el caso de uso no tiene que pasárselo a
 * cada uno, que es como se acaban colando escrituras fuera de la transacción.
 */
@Injectable()
export class UnidadDeTrabajo {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Corre `fn` dentro de una transacción. Si ya hay una abierta se reutiliza,
   * de modo que un caso de uso puede invocar a otro sin anidar transacciones
   * ni arriesgarse a que la interna confirme por su cuenta.
   */
  async ejecutar<T>(fn: (gestor: EntityManager) => Promise<T>): Promise<T> {
    const enCurso = almacen.getStore();
    if (enCurso) return fn(enCurso);

    return this.dataSource.transaction(async (gestor) => {
      /* El colegio de la petición, para la RLS: dura lo que esta transacción. */
      const colegio = colegioEnContexto();
      if (colegio) await fijarColegio(gestor, colegio);
      return almacen.run(gestor, () => fn(gestor));
    });
  }

  /**
   * El gestor de la transacción en curso, o el de la conexión si no hay ninguna.
   * Es lo que usan los repositorios para no salirse de la transacción.
   */
  get gestor(): EntityManager {
    return almacen.getStore() ?? this.dataSource.manager;
  }

  /**
   * Corre `fn` sin que un fallo suyo arrastre a la transacción en curso.
   *
   * Dentro de una transacción, un error de Postgres la deja abortada: todo lo
   * que venga después se rechaza hasta el final, aunque quien llamó haya
   * atrapado el error. Es lo que dejaba la bandeja de salida reintentando el
   * mismo evento cada dos segundos: el manejador de tableros atrapaba su fallo,
   * pero el `UPDATE` que marca el evento como publicado ya no podía correr.
   * Con un punto de guardado, el fallo se deshace solo hasta ahí, la
   * transacción sigue viva y el error se relanza para quien quiera atraparlo.
   * Fuera de una transacción no hace falta y corre tal cual.
   */
  async aislarFallo<T>(fn: () => Promise<T>): Promise<T> {
    const gestor = almacen.getStore();
    if (!gestor) return fn();

    const punto = `sp_${randomUUID().replace(/-/g, '')}`;
    await gestor.query(`SAVEPOINT ${punto}`);
    try {
      const resultado = await fn();
      await gestor.query(`RELEASE SAVEPOINT ${punto}`);
      return resultado;
    } catch (error) {
      await gestor.query(`ROLLBACK TO SAVEPOINT ${punto}`);
      throw error;
    }
  }

  /** True si estamos dentro de una transacción; útil para aserciones. */
  get hayTransaccion(): boolean {
    return almacen.getStore() !== undefined;
  }

  /**
   * El repositorio de una entidad, atado a la transacción en curso.
   *
   * Es el reemplazo de `dataSource.getRepository()`, y no es un cambio de
   * nombre: aquel pedía una conexión del pool, de modo que un `save` hecho
   * dentro de una transacción abierta se confirmaba por su cuenta y quedaba
   * puesto aunque la transacción se revirtiera después. Este pasa por
   * `gestor`, así que entra donde corresponde sin que nadie se acuerde.
   *
   * Junto con `BaseDeDatos`, aquí termina el trato con el ORM: es el único
   * método del sistema que devuelve un tipo de TypeORM, y lo hace a
   * conciencia —las entidades son suyas, y envolverlas en un repositorio
   * propio que reimplemente `find` y `save` sería una capa que no abstrae
   * nada y hay que mantener—.
   */
  repositorio<E extends ObjectLiteral>(
    entidad: EntityTarget<E>,
  ): Repository<E> {
    return this.gestor.getRepository(entidad);
  }
}
