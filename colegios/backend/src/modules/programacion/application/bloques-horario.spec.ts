import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { CacheService } from '../../../shared/cache/cache.service';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import { Conflicto } from '../../../shared/common/errores/errores-dominio';
import { ProgramacionService } from './programacion.service';

const aulaId = '019a0000-0000-7000-8000-000000000010';

/** Un servicio cuyo gestor dice si hay cruce y anota lo que se guarda. */
function preparar(hayCruce: boolean) {
  const consultas: { sql: string; parametros?: unknown[] }[] = [];
  const query = jest
    .fn<Promise<unknown[]>, [sql: string, parametros?: unknown[]]>()
    .mockImplementation((sql: string, parametros?: unknown[]) => {
      consultas.push({ sql, parametros });
      if (sql.includes('FROM bloques_horario'))
        return Promise.resolve(hayCruce ? [{ '?column?': 1 }] : []);
      return Promise.resolve([]);
    });
  const repo = {
    save: jest.fn((b: unknown) => Promise.resolve(b)),
    findOne: jest.fn().mockResolvedValue(null),
  };
  const gestor = { query, getRepository: jest.fn(() => repo) };
  const ejecutar = jest.fn((fn: (g: EntityManager) => Promise<unknown>) =>
    fn(gestor as unknown as EntityManager),
  );
  const servicio = new ProgramacionService(
    { consultar: jest.fn().mockResolvedValue([]) } as unknown as BaseDeDatos,
    { ejecutar } as unknown as UnidadDeTrabajo,
    { invalidar: jest.fn() } as unknown as CacheService,
    { publicar: jest.fn() } as unknown as Publicador,
  );
  return { servicio, repo, consultas };
}

const receso = {
  asignacionId: null,
  aulaId,
  diaSemana: 2,
  horaInicio: '10:30',
  horaFin: '10:50',
  tipo: 'receso' as const,
};

describe('bloques del horario de un aula', () => {
  it('rechaza un bloque que se cruza con otro del aula y no lo guarda', async () => {
    const { servicio, repo } = preparar(true);

    await expect(servicio.agregarBloque(receso)).rejects.toBeInstanceOf(
      Conflicto,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('guarda el bloque si la franja está libre, tras bloquear el aula', async () => {
    const { servicio, repo, consultas } = preparar(false);

    await servicio.agregarBloque(receso);

    expect(repo.save).toHaveBeenCalledTimes(1);
    const cerrojo = consultas.findIndex((c) =>
      c.sql.includes('pg_advisory_xact_lock'),
    );
    const cruce = consultas.findIndex((c) =>
      c.sql.includes('FROM bloques_horario'),
    );
    expect(cerrojo).toBeGreaterThanOrEqual(0);
    expect(cerrojo).toBeLessThan(cruce);
    expect(consultas[cruce].parametros).toEqual([
      aulaId,
      2,
      '10:30',
      '10:50',
      'receso',
      null,
    ]);
  });

  it('rechaza un bloque cuya hora de fin no es posterior a la de inicio', async () => {
    const { servicio, repo } = preparar(false);

    await expect(
      servicio.agregarBloque({
        ...receso,
        horaInicio: '11:00',
        horaFin: '10:00',
      }),
    ).rejects.toThrow('La hora de fin tiene que ser posterior a la de inicio');
    expect(repo.save).not.toHaveBeenCalled();
  });
});
