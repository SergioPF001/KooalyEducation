import { IsNull } from 'typeorm';
import { CurriculoService } from './curriculo.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { CacheService } from '../../../shared/cache/cache.service';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  NoEncontrado,
  SinPermiso,
  Conflicto,
} from '../../../shared/common/errores/errores-dominio';

describe('Currículo: aislamiento de catálogos', () => {
  const filas = [
    {
      id: 'curso-propio',
      institucionId: 'colegio-1',
      nombre: 'Álgebra',
      horasSemanales: 2,
    },
    {
      id: 'curso-ajeno',
      institucionId: 'colegio-2',
      nombre: 'Geometría',
      horasSemanales: 3,
    },
    {
      id: 'curso-compartido',
      institucionId: null,
      nombre: 'Catálogo',
      horasSemanales: 4,
    },
  ];
  const repo = {
    findOne: jest.fn(
      ({ where }: { where: { id: string; institucionId: string } }) =>
        Promise.resolve(
          filas.find(
            (f) => f.id === where.id && f.institucionId === where.institucionId,
          ) ?? null,
        ),
    ),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    create: jest.fn((datos: object) => ({ id: 'area-nueva', ...datos })),
    find: jest.fn().mockResolvedValue([]),
  };
  const gestor = {
    getRepository: () => repo,
    query: jest.fn().mockResolvedValue([]),
  };
  const bd = {
    uno: jest.fn().mockResolvedValue(null),
    consultar: jest.fn().mockResolvedValue([]),
  };
  const cache = {
    invalidar: jest.fn().mockResolvedValue(undefined),
    envolver: jest.fn(({ cargar }: { cargar: () => Promise<unknown> }) =>
      cargar(),
    ),
  };
  const publicar = jest.fn().mockResolvedValue(undefined);
  const servicio = new CurriculoService(
    bd as unknown as BaseDeDatos,
    {
      repositorio: () => repo,
      ejecutar: (fn: (g: typeof gestor) => Promise<unknown>) => fn(gestor),
    } as unknown as UnidadDeTrabajo,
    cache as unknown as CacheService,
    { publicar } as unknown as Publicador,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    bd.uno.mockResolvedValue(null);
    bd.consultar.mockResolvedValue([]);
  });

  it.each(['curso-ajeno', 'curso-compartido'])(
    'impide modificar %s aunque llegue por ID directo',
    async (id) => {
      await expect(
        servicio.editarCurso(id, { horasSemanales: 5 }, 'colegio-1'),
      ).rejects.toBeInstanceOf(NoEncontrado);
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it.each(['curso-ajeno', 'curso-compartido'])(
    'impide eliminar %s',
    async (id) => {
      await expect(
        servicio.eliminarCurso(id, 'colegio-1'),
      ).rejects.toBeInstanceOf(NoEncontrado);
      expect(repo.softDelete).not.toHaveBeenCalled();
      expect(gestor.query).not.toHaveBeenCalled();
    },
  );

  it('permite modificar un curso propio y conserva su dueño', async () => {
    const curso = await servicio.editarCurso(
      'curso-propio',
      { horasSemanales: 5 },
      'colegio-1',
    );
    expect(curso.institucionId).toBe('colegio-1');
    expect(curso.horasSemanales).toBe(5);
    expect(repo.save).toHaveBeenCalledWith(curso);
  });

  it('cada área nueva se guarda con la institución explícita del actor', async () => {
    bd.consultar.mockResolvedValueOnce([{ siguiente: 1 }]);
    await servicio.crearArea({ nombre: 'Ciencias' }, 'colegio-1');
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        institucionId: 'colegio-1',
        nombre: 'Ciencias',
      }),
    );
  });

  it('no reutiliza una caché global del catálogo ni consulta cursos ajenos', async () => {
    await servicio.catalogo('colegio-1');
    expect(cache.envolver).toHaveBeenCalledWith(
      expect.objectContaining({ partes: ['colegio-1'] }),
    );
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: [
          { institucionId: 'colegio-1', eliminadoEn: IsNull() },
          { institucionId: IsNull(), eliminadoEn: IsNull() },
        ],
      }),
    );
  });

  it('un administrador no puede editar la rúbrica de un curso compartido o ajeno', async () => {
    const actor = {
      roles: ['admin'],
      institucionId: 'colegio-1',
    } as unknown as Actor;
    await expect(
      servicio.crearCompetencia(
        { cursoId: 'curso-ajeno', descripcion: 'Cambio' },
        actor,
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('rechaza un orden que incluya áreas ajenas antes de escribir', async () => {
    bd.consultar.mockResolvedValueOnce([{ id: 'area-propia' }]);
    await expect(
      servicio.ordenarAreas(['area-ajena'], 'colegio-1'),
    ).rejects.toBeInstanceOf(Conflicto);
    expect(gestor.query).not.toHaveBeenCalled();
  });
});
