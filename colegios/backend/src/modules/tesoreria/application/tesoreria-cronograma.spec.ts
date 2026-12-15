import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import { TesoreriaService } from './tesoreria.service';

const matriculaId = '019a0000-0000-7000-8000-000000000002';
const pension = {
  id: '019a0000-0000-7000-8000-000000000003',
  montoBase: '380.00',
  moneda: 'PEN',
};

/** Un servicio cuyo gestor responde la matrícula dada y cuenta los cargos. */
function preparar(matricula: { anio: number; matriculado: string }) {
  const insertados: { periodoMes: string; venceEn: string }[] = [];
  const query = jest
    .fn<Promise<unknown[]>, [sql: string, parametros?: unknown[]]>()
    .mockImplementation((sql: string, parametros?: unknown[]) => {
      if (sql.includes('FROM matriculas m'))
        return Promise.resolve([{ institucion_id: 'colegio', ...matricula }]);
      if (sql.includes('MAX(b.descuento_pct)'))
        return Promise.resolve([{ pct: '0' }]);
      if (sql.includes('INSERT INTO cargos')) {
        insertados.push({
          periodoMes: String(parametros?.[3]),
          venceEn: String(parametros?.[8]),
        });
        return Promise.resolve([{ id: 'cargo' }]);
      }
      return Promise.resolve([]);
    });
  const repo = { find: jest.fn().mockResolvedValue([pension]) };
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
  return { servicio, insertados, publicar };
}

describe('cronograma de pensiones', () => {
  it('cobra desde el mes de la matrícula, no desde marzo', async () => {
    const { servicio, insertados } = preparar({
      anio: 2026,
      matriculado: '2026-10',
    });

    const { generados } = await servicio.generarCronograma({ matriculaId });

    expect(generados).toBe(3);
    expect(insertados.map((c) => c.periodoMes)).toEqual([
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ]);
  });

  it('matriculado antes de que empiece el año, cobra el año entero', async () => {
    const { servicio, insertados } = preparar({
      anio: 2027,
      matriculado: '2026-12',
    });

    await servicio.generarCronograma({ matriculaId });

    /* Y con el año del año lectivo, no con el del reloj. */
    expect(insertados).toHaveLength(10);
    expect(insertados[0]).toEqual({
      periodoMes: '2027-03-01',
      venceEn: '2027-03-15',
    });
  });

  it('no cobra nada si la matrícula es posterior al año', async () => {
    const { servicio, insertados, publicar } = preparar({
      anio: 2026,
      matriculado: '2027-01',
    });

    const { generados } = await servicio.generarCronograma({ matriculaId });

    expect(generados).toBe(0);
    expect(insertados).toHaveLength(0);
    expect(publicar).not.toHaveBeenCalled();
  });
});
