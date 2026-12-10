import { AlcanceService } from './alcance.service';
import type { BaseDeDatos } from '../database/base-de-datos';
import { SinPermiso } from '../common/errores/errores-dominio';
import type { Actor } from './actor';
import type { RecursosInstitucionService } from './recursos-institucion.service';

/**
 * El alcance: sobre *quién* puede actuar cada actor.
 *
 * Esta prueba es la razón por la que el servicio recibe `BaseDeDatos` y no un
 * `DataSource`. Comprueba la regla que impide que un apoderado lea las notas
 * del hijo de otro cambiando un identificador en la URL —la mitad que suele
 * faltar cuando solo hay roles— y lo hace sin Postgres, sin Redis y sin
 * levantar Nest: se pasan dos objetos que cumplen los contratos y ya está.
 *
 * Antes no era posible. `DataSource` es una clase, no una interfaz, y fingirla
 * obliga a fingir el ORM entero; el resultado práctico era que el núcleo de
 * autorización no tenía pruebas.
 */

/** Una base que devuelve lo que se le diga y anota qué le preguntaron. */
class BaseDeMentira implements BaseDeDatos {
  readonly consultas: { sql: string; parametros: unknown[] }[] = [];

  constructor(private readonly respuestas: Record<string, object[]>) {}

  consultar<F extends object>(
    sql: string,
    parametros: unknown[] = [],
  ): Promise<F[]> {
    this.consultas.push({ sql, parametros });
    /* Se busca por un trozo del SQL: escribir la consulta entera en la prueba
       la ataría al formato, y cambiar una sangría la rompería sin que nada
       haya cambiado de verdad. */
    const encontrada = Object.entries(this.respuestas).find(([fragmento]) =>
      sql.includes(fragmento),
    );
    return Promise.resolve((encontrada?.[1] ?? []) as F[]);
  }

  async uno<F extends object>(
    sql: string,
    parametros: unknown[] = [],
  ): Promise<F | null> {
    const filas = await this.consultar<F>(sql, parametros);
    return filas[0] ?? null;
  }

  ejecutar(): Promise<number> {
    throw new Error('El alcance solo lee; que escriba es un error.');
  }
}

/** Un actor mínimo; cada prueba rellena solo lo que le importa. */
function actor(parcial: Partial<Actor>): Actor {
  return {
    usuarioId: 'u-1',
    institucionId: 'i-1',
    roles: [],
    permisos: new Set(),
    alumnoId: null,
    docenteId: null,
    apoderadoId: null,
    superAdmin: false,
    ...parcial,
  };
}

const TABLAS_EXISTEN = { existe: true };
const recursos = {
  exigir: jest.fn().mockResolvedValue(undefined),
} as unknown as RecursosInstitucionService;

describe('AlcanceService', () => {
  it('deja a un apoderado ver a su pupilo', async () => {
    const bd = new BaseDeMentira({
      'FROM apoderado_alumno': [{ alumno_id: 'alumno-propio' }],
    });
    const alcance = new AlcanceService(bd, recursos);

    await expect(
      alcance.exigirAccesoAlumno(
        actor({ apoderadoId: 'apo-1' }),
        'alumno-propio',
      ),
    ).resolves.toBeUndefined();
  });

  it('no deja a un apoderado ver al hijo de otro', async () => {
    /* El vínculo existe, pero es con otro alumno: es el caso que un control
       basado solo en roles deja pasar. */
    const bd = new BaseDeMentira({
      'FROM apoderado_alumno': [{ alumno_id: 'alumno-propio' }],
      to_regclass: [TABLAS_EXISTEN],
    });
    const alcance = new AlcanceService(bd, recursos);

    await expect(
      alcance.exigirAccesoAlumno(
        actor({ apoderadoId: 'apo-1' }),
        'alumno-ajeno',
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it('no revela si el alumno existe', async () => {
    const bd = new BaseDeMentira({});
    const alcance = new AlcanceService(bd, recursos);

    /* El mensaje es el mismo para «no existe» y para «no te corresponde».
       Distinguirlos convertiría el endpoint en una forma de averiguar qué
       identificadores son válidos. */
    await expect(
      alcance.exigirAccesoAlumno(actor({ apoderadoId: 'apo-1' }), 'quien-sea'),
    ).rejects.toThrow('No tienes acceso a los datos de este alumno');
  });

  it('deja a cada alumno ver lo suyo sin preguntar a la base', async () => {
    const bd = new BaseDeMentira({});
    const alcance = new AlcanceService(bd, recursos);

    await alcance.exigirAccesoAlumno(actor({ alumnoId: 'yo' }), 'yo');

    /* Es un dato que ya viene en el actor: ir a la base por él sería una
       consulta por petición para confirmar algo que ya se sabe. */
    expect(bd.consultas).toHaveLength(0);
  });

  it('deja pasar a administración sin consultar', async () => {
    const bd = new BaseDeMentira({});
    const alcance = new AlcanceService(bd, recursos);

    await alcance.exigirAccesoAlumno(actor({ roles: ['admin'] }), 'cualquiera');

    expect(bd.consultas).toHaveLength(0);
  });

  it('deja al docente ver a quien le dicta', async () => {
    const bd = new BaseDeMentira({
      to_regclass: [TABLAS_EXISTEN],
      'FROM matriculas m': [{ hay: 1 }],
    });
    const alcance = new AlcanceService(bd, recursos);

    await expect(
      alcance.exigirAccesoAlumno(actor({ docenteId: 'doc-1' }), 'alumno-suyo'),
    ).resolves.toBeUndefined();
  });

  it('pide el vínculo con la fecha de hoy y no todos los que hubo', async () => {
    const bd = new BaseDeMentira({ 'FROM apoderado_alumno': [] });
    const alcance = new AlcanceService(bd, recursos);

    await alcance.pupilosDe('apo-1');

    /* Un vínculo caducado no da acceso: la consulta tiene que acotarlo por
       fecha, y esto lo deja fijado. */
    const sql = bd.consultas[0].sql;
    expect(sql).toContain('desde <= CURRENT_DATE');
    expect(sql).toContain('v.hasta IS NULL OR v.hasta >= CURRENT_DATE');
    expect(bd.consultas[0].parametros).toEqual(['apo-1']);
  });

  it('no convierte acceso delegado a pagos en acceso institucional a notas', async () => {
    const alcance = new AlcanceService(new BaseDeMentira({}), recursos);
    await expect(
      alcance.exigirAccesoAlumno(
        actor({ roles: ['apoderado', 'admin_pagos'], apoderadoId: 'apo-1' }),
        'alumno-ajeno',
        ['notas'],
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it('rechaza ver pagos de un alumno por ser únicamente su docente', async () => {
    const bd = new BaseDeMentira({
      to_regclass: [TABLAS_EXISTEN],
      'FROM matriculas m': [{ hay: 1 }],
    });
    const alcance = new AlcanceService(bd, recursos);
    await expect(
      alcance.exigirAccesoAlumno(
        actor({ docenteId: 'doc-1' }),
        'alumno-suyo',
        ['pagos'],
        false,
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it('rechaza matrices de todos los alumnos a una familia incluso si cursa allí', async () => {
    const alcance = new AlcanceService(
      new BaseDeMentira({ 'FROM matriculas m': [{ hay: 1 }] }),
      recursos,
    );
    await expect(
      alcance.exigirGestionAsignacion(actor({ alumnoId: 'yo' }), 'asignacion'),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it('un docente solo administra la matriz de su asignación', async () => {
    const alcance = new AlcanceService(new BaseDeMentira({}), recursos);
    await expect(
      alcance.exigirGestionAsignacion(
        actor({ docenteId: 'doc-1' }),
        'asignacion-ajena',
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it('también exige institución al administrador antes de conceder acceso', async () => {
    const rechazados = {
      exigir: jest.fn().mockRejectedValue(new SinPermiso()),
    } as unknown as RecursosInstitucionService;
    const alcance = new AlcanceService(new BaseDeMentira({}), rechazados);
    await expect(
      alcance.exigirAccesoAlumno(actor({ roles: ['admin'] }), 'otro-colegio'),
    ).rejects.toBeInstanceOf(SinPermiso);
  });
});
