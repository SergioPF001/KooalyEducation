import { BaseDeDatosPostgres } from './postgres.adaptador';
import type { UnidadDeTrabajo } from './unidad-de-trabajo';

/**
 * El adaptador tiene una sola decisión propia, y es la que se prueba aquí:
 * normalizar el recuento de filas, que TypeORM devuelve de dos formas según
 * si la sentencia lleva `RETURNING` o no.
 *
 * Es la clase de detalle que funciona por casualidad hasta que una consulta
 * cambia de forma y el `if (!afectadas) throw` de arriba empieza a mentir.
 */

/** Una unidad de trabajo que solo sabe devolver lo que se le puso. */
function uowQueDevuelve(resultado: unknown): UnidadDeTrabajo {
  const consultas: unknown[][] = [];
  return {
    consultas,
    gestor: {
      query: (sql: string, parametros: unknown[]) => {
        consultas.push([sql, parametros]);
        return Promise.resolve(resultado);
      },
    },
  } as unknown as UnidadDeTrabajo;
}

describe('BaseDeDatosPostgres', () => {
  describe('ejecutar', () => {
    it('cuenta las filas tocadas por un UPDATE sin RETURNING', async () => {
      /* Forma `[filas devueltas, cuántas se tocaron]`. */
      const bd = new BaseDeDatosPostgres(uowQueDevuelve([[], 3]));
      await expect(bd.ejecutar('UPDATE usuarios SET ...')).resolves.toBe(3);
    });

    it('cuenta cero cuando el UPDATE no encontró nada', async () => {
      const bd = new BaseDeDatosPostgres(uowQueDevuelve([[], 0]));
      await expect(bd.ejecutar('UPDATE usuarios SET ...')).resolves.toBe(0);
    });

    it('cuenta las filas de un INSERT con RETURNING', async () => {
      /* Aquí TypeORM devuelve directamente las filas, sin el par. */
      const bd = new BaseDeDatosPostgres(
        uowQueDevuelve([{ id: 'a' }, { id: 'b' }]),
      );
      await expect(bd.ejecutar('INSERT ... RETURNING id')).resolves.toBe(2);
    });

    it('no confunde dos filas devueltas con el par de recuento', async () => {
      /* El caso que obliga a mirar el contenido y no solo la longitud: dos
         filas también son un array de dos. Se distinguen porque el recuento
         es un número y una fila nunca lo es. */
      const bd = new BaseDeDatosPostgres(
        uowQueDevuelve([{ id: 'a' }, { id: 'b' }]),
      );
      await expect(bd.ejecutar('UPDATE ... RETURNING id')).resolves.toBe(2);
    });
  });

  describe('uno', () => {
    it('devuelve la primera fila', async () => {
      const bd = new BaseDeDatosPostgres(
        uowQueDevuelve([{ maximo: 7 }, { maximo: 9 }]),
      );
      await expect(bd.uno('SELECT ...')).resolves.toEqual({ maximo: 7 });
    });

    it('devuelve null sin filas, y no undefined', async () => {
      /* La diferencia importa: `undefined` se cuela por un `?.` y aparece
         mucho más lejos; `null` está en el tipo y hay que tratarlo. */
      const bd = new BaseDeDatosPostgres(uowQueDevuelve([]));
      await expect(bd.uno('SELECT ...')).resolves.toBeNull();
    });
  });

  describe('consultar', () => {
    it('pasa los parámetros aparte del texto', async () => {
      const uow = uowQueDevuelve([]);
      const bd = new BaseDeDatosPostgres(uow);

      await bd.consultar('SELECT * FROM usuarios WHERE id = $1', ['u-1']);

      /* Que viajen separados es lo que impide que un valor con comilla se
         convierta en SQL. */
      expect(
        (uow as unknown as { consultas: unknown[][] }).consultas[0],
      ).toEqual(['SELECT * FROM usuarios WHERE id = $1', ['u-1']]);
    });
  });
});
