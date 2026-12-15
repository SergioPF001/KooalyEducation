import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import { TesoreriaService } from './tesoreria.service';

const matriculaId = '019a0000-0000-7000-8000-000000000002';

/** Un servicio con una deuda abierta de S/ 30 en un solo cargo. */
function preparar() {
  const query = jest
    .fn<Promise<unknown[]>, [sql: string, parametros?: unknown[]]>()
    .mockImplementation((sql: string) => {
      if (sql.includes('FROM cargos c'))
        return Promise.resolve([{ id: 'cargo-1', saldo: '30.00' }]);
      if (sql.includes('COALESCE(MAX(numero), 0) + 1'))
        return Promise.resolve([{ siguiente: 1 }]);
      return Promise.resolve([]);
    });
  const repo = {
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn((x: unknown) => Promise.resolve(x)),
    update: jest.fn().mockResolvedValue(undefined),
    create: jest.fn((x: object) => ({ id: 'comprobante-1', ...x })),
  };
  const gestor = { query, getRepository: jest.fn(() => repo) };
  const ejecutar = jest.fn((fn: (g: EntityManager) => Promise<unknown>) =>
    fn(gestor as unknown as EntityManager),
  );
  const publicar = jest.fn().mockResolvedValue(undefined);
  const servicio = new TesoreriaService(
    {} as BaseDeDatos,
    { ejecutar } as unknown as UnidadDeTrabajo,
    { publicar } as unknown as Publicador,
  );
  return { servicio, publicar };
}

const cobro = {
  matriculaId,
  medioPagoId: 'efectivo',
  registradoPor: 'caja',
  idempotencyKey: 'clave-1',
};

describe('registro de pagos de caja', () => {
  it('rechaza un cobro mayor que la deuda abierta y no publica nada', async () => {
    const { servicio, publicar } = preparar();

    await expect(
      servicio.registrarPago({ ...cobro, monto: 50 }),
    ).rejects.toBeInstanceOf(ReglaViolada);
    expect(publicar).not.toHaveBeenCalled();
  });

  it('registra un cobro que cubre exactamente la deuda', async () => {
    const { servicio, publicar } = preparar();

    const { pago, comprobante } = await servicio.registrarPago({
      ...cobro,
      monto: 30,
    });

    expect(pago.monto).toBe('30.00');
    expect(comprobante).toEqual(
      expect.objectContaining({ serie: 'B001', numero: 1 }),
    );
    expect(publicar).toHaveBeenCalledTimes(1);
  });

  it('un cobro en línea con sobrante se registra igual: el dinero ya entró', async () => {
    const { servicio } = preparar();

    await expect(
      servicio.registrarPago({
        ...cobro,
        monto: 50,
        ordenIzipay: 'orden-1',
        idempotencyKey: 'izipay:orden-1',
      }),
    ).resolves.toHaveProperty('pago.monto', '50.00');
  });
});

describe('marcado diario de cargos vencidos', () => {
  function conUpdate(resultado: unknown) {
    const query = jest.fn().mockResolvedValue(resultado);
    const ejecutar = jest.fn((fn: (g: EntityManager) => Promise<unknown>) =>
      fn({ query } as unknown as EntityManager),
    );
    const publicar = jest.fn().mockResolvedValue(undefined);
    const servicio = new TesoreriaService(
      {} as BaseDeDatos,
      { ejecutar } as unknown as UnidadDeTrabajo,
      { publicar } as unknown as Publicador,
    );
    return { servicio, publicar };
  }

  it('lee las filas de la tupla del UPDATE y publica un lote con UUID', async () => {
    const { servicio, publicar } = conUpdate([
      [
        { matricula_id: 'm-1' },
        { matricula_id: 'm-1' },
        { matricula_id: 'm-2' },
      ],
      3,
    ]);

    await expect(servicio.marcarVencidos()).resolves.toBe(3);
    const [evento] = publicar.mock.calls[0] as [
      { agregadoId: string; carga: { matriculaIds: string[] } },
    ];
    expect(evento.agregadoId).toMatch(/^[0-9a-f-]{36}$/);
    expect(evento.carga.matriculaIds).toEqual(['m-1', 'm-2']);
  });

  it('sin cargos que vencer no publica nada', async () => {
    const { servicio, publicar } = conUpdate([[], 0]);

    await expect(servicio.marcarVencidos()).resolves.toBe(0);
    expect(publicar).not.toHaveBeenCalled();
  });
});
