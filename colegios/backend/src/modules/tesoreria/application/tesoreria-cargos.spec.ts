import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IsNull, type EntityManager } from 'typeorm';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import { ConceptoCobrable } from '../infrastructure/entities/tesoreria.entity';
import {
  AsignarCargoDto,
  AsignarCargoMasivoDto,
} from '../interface/dto/tesoreria.dto';
import { TesoreriaService } from './tesoreria.service';

const institucionId = '019a0000-0000-7000-8000-000000000001';
const matriculaId = '019a0000-0000-7000-8000-000000000002';
const conceptoId = '019a0000-0000-7000-8000-000000000003';
const actorId = '019a0000-0000-7000-8000-000000000004';
const datos = {
  institucionId,
  matriculaId,
  actorId,
  conceptoManual: '  Excursión   al museo ',
  monto: 45.5,
  venceEn: '2026-12-15',
};
const delCatalogo = {
  institucionId,
  matriculaId,
  actorId,
  conceptoId,
  monto: datos.monto,
  venceEn: datos.venceEn,
};

function preparar(existente: Partial<ConceptoCobrable> | null = null) {
  const repo = {
    findOne: jest.fn().mockResolvedValue(existente),
    create: jest.fn((campos: Partial<ConceptoCobrable>) => ({
      ...campos,
      id: conceptoId,
    })),
    save: jest.fn((concepto: ConceptoCobrable) => Promise.resolve(concepto)),
  };
  const query = jest
    .fn<Promise<unknown[]>, [sql: string, parametros?: unknown[]]>()
    .mockImplementation((sql: string) => {
      if (sql.includes('FROM matriculas m'))
        return Promise.resolve([{ matricula_id: matriculaId, pct: '10' }]);
      if (sql.includes('MAX(b.descuento_pct)'))
        return Promise.resolve([{ pct: '10' }]);
      if (sql.includes('INSERT INTO cargos'))
        return Promise.resolve([{ id: 'cargo', matricula_id: matriculaId }]);
      return Promise.resolve([]);
    });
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
  return { servicio, repo, query, ejecutar, publicar };
}

describe('cargos manuales de tesorería', () => {
  it('crea un concepto único del colegio y asigna el importe con la beca vigente', async () => {
    const { servicio, repo, query, ejecutar, publicar } = preparar();
    await servicio.asignarCargo(datos);
    expect(ejecutar).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        institucionId,
        nombre: 'Excursión al museo',
        periodicidad: 'unica',
        montoBase: '45.50',
        moneda: 'PEN',
      }),
    );
    const insercion = query.mock.calls.find(([sql]) =>
      sql.includes('INSERT INTO cargos'),
    )!;
    expect(insercion[1]).toEqual([
      expect.any(String),
      matriculaId,
      conceptoId,
      null,
      45.5,
      4.55,
      40.95,
      '2026-12-15',
    ]);
    expect(publicar).toHaveBeenCalledTimes(1);
  });

  it('reutiliza un concepto escrito a mano sin modificar el catálogo existente', async () => {
    const { servicio, repo, query } = preparar({
      id: conceptoId,
      nombre: 'Excursión al museo',
      periodicidad: 'unica',
    });
    await servicio.asignarCargo(datos);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: [
          expect.objectContaining({ institucionId }),
          expect.objectContaining({
            institucionId: IsNull(),
          }),
        ],
      }),
    );
    expect(query.mock.calls[0]).toEqual([
      expect.stringContaining('pg_advisory_xact_lock'),
      [`concepto-manual:${institucionId}:excursión al museo`],
    ]);
  });

  it('mantiene el periodo mensual cuando se elige el concepto del catálogo', async () => {
    const { servicio, repo, query } = preparar({
      id: conceptoId,
      institucionId,
      nombre: 'Pensión',
      periodicidad: 'mensual',
    });
    await servicio.asignarCargo(delCatalogo);
    expect(repo.save).not.toHaveBeenCalled();
    expect(
      query.mock.calls.find(([sql]) =>
        sql.includes('INSERT INTO cargos'),
      )![1]![3],
    ).toBe('2026-12-01');
  });

  it('acepta nombres manuales en cargas masivas, aplica becas y usa el mismo concepto', async () => {
    const { servicio, repo, query } = preparar();
    expect(await servicio.asignarCargoMasivo(datos)).toEqual({
      asignados: 1,
      omitidos: 0,
    });
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(
      query.mock.calls.find(([sql]) => sql.includes('INSERT INTO cargos'))![1],
    ).toEqual([
      [expect.any(String)],
      [matriculaId],
      conceptoId,
      null,
      '45.50',
      '2026-12-15',
      ['4.55'],
    ]);
  });

  it('no publica el cargo si la inserción falla', async () => {
    const { servicio, query, publicar } = preparar();
    query.mockImplementation((sql: string) =>
      sql.includes('INSERT INTO cargos')
        ? Promise.reject(new Error('Fallo al insertar'))
        : Promise.resolve([]),
    );
    await expect(servicio.asignarCargo(datos)).rejects.toThrow(
      'Fallo al insertar',
    );
    expect(publicar).not.toHaveBeenCalled();
  });

  it('rechaza combinar un identificador y un nombre manual', async () => {
    const { servicio, repo, query } = preparar();
    await expect(
      servicio.asignarCargo({ ...datos, conceptoId }),
    ).rejects.toThrow('Elegí un concepto');
    expect(repo.save).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it('rechaza conceptos pertenecientes a otro colegio', async () => {
    const { servicio, query } = preparar({
      id: conceptoId,
      institucionId: 'otro-colegio',
    });
    await expect(servicio.asignarCargo(delCatalogo)).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
});

describe.each([AsignarCargoDto, AsignarCargoMasivoDto])(
  'validación HTTP de %p',
  (Dto) => {
    it('permite escritura manual y normaliza espacios sin exigir un identificador', async () => {
      const dto = plainToInstance(Dto, datos);
      expect(dto.conceptoManual).toBe('Excursión al museo');
      expect(await validate(dto)).toHaveLength(0);
    });
    it('rechaza nombre vacío, ausente, demasiado largo e importe con más de dos decimales', async () => {
      for (const conceptoManual of ['', '  ', undefined, 'a'.repeat(121)]) {
        expect(
          (await validate(plainToInstance(Dto, { ...datos, conceptoManual })))
            .length,
        ).toBeGreaterThan(0);
      }
      expect(
        (await validate(plainToInstance(Dto, { ...datos, monto: 45.555 })))
          .length,
      ).toBeGreaterThan(0);
    });
  },
);
