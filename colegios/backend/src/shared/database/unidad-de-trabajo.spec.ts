import type { DataSource, EntityManager } from 'typeorm';
import { UnidadDeTrabajo } from './unidad-de-trabajo';

/** Un DataSource de mentira: la transacción solo anota el SQL que recibe. */
function crear() {
  const sql: string[] = [];
  const gestor = {
    query: jest.fn((consulta: string) => {
      sql.push(consulta);
      return Promise.resolve([]);
    }),
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (fn: (g: EntityManager) => Promise<unknown>) => fn(gestor),
    manager: gestor,
  } as unknown as DataSource;
  return { uow: new UnidadDeTrabajo(dataSource), sql };
}

describe('UnidadDeTrabajo.aislarFallo', () => {
  it('dentro de una transacción, envuelve lo que corre en un punto de guardado', async () => {
    const { uow, sql } = crear();
    const resultado = await uow.ejecutar(() =>
      uow.aislarFallo(() => Promise.resolve(42)),
    );

    expect(resultado).toBe(42);
    expect(sql[0]).toMatch(/^SAVEPOINT sp_[0-9a-f]{32}$/);
    expect(sql[1]).toBe(sql[0].replace('SAVEPOINT', 'RELEASE SAVEPOINT'));
  });

  it('si falla, vuelve al punto de guardado y relanza el error', async () => {
    const { uow, sql } = crear();
    const fallo = new Error('permiso denegado a la vista materializada');

    await expect(
      uow.ejecutar(() => uow.aislarFallo(() => Promise.reject(fallo))),
    ).rejects.toBe(fallo);
    expect(sql[1]).toBe(sql[0].replace('SAVEPOINT', 'ROLLBACK TO SAVEPOINT'));
  });

  it('fuera de una transacción no abre ningún punto de guardado', async () => {
    const { uow, sql } = crear();
    await expect(uow.aislarFallo(() => Promise.resolve('ok'))).resolves.toBe(
      'ok',
    );
    expect(sql).toEqual([]);
  });
});
