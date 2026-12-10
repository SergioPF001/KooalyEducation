import type { DataSource, EntityManager } from 'typeorm';
import { conContexto } from '../common/contexto/contexto-peticion';
import { tocaTablaAislada } from './aislamiento-colegio';
import { BaseDeDatosPostgres } from './postgres.adaptador';
import { UnidadDeTrabajo } from './unidad-de-trabajo';

const COLEGIO = '00000000-0000-4000-8000-0000000000aa';

const enPeticion = <T>(institucionId: string | null, fn: () => T): T =>
  conContexto(
    { peticionId: 'p', usuarioId: institucionId ? 'u' : null, institucionId, ip: null, agente: null },
    fn,
  );

/** Un DataSource que registra lo que pasa por la transacción y fuera de ella. */
function fuente() {
  const enTransaccion: [string, unknown[]][] = [];
  const sueltas: [string, unknown[]][] = [];
  const gestorDe = (destino: [string, unknown[]][]) =>
    ({
      query: (sql: string, parametros: unknown[] = []) => {
        destino.push([sql, parametros]);
        return Promise.resolve([]);
      },
    }) as unknown as EntityManager;
  const dataSource = {
    manager: gestorDe(sueltas),
    transaction: (fn: (g: EntityManager) => Promise<unknown>) => fn(gestorDe(enTransaccion)),
  } as unknown as DataSource;
  return { dataSource, enTransaccion, sueltas };
}

describe('tocaTablaAislada', () => {
  it.each([
    'SELECT id FROM usuarios WHERE email = $1',
    'SELECT c.nombre FROM asignaciones a JOIN cursos c ON c.id = a.curso_id',
    'update MEDIOS_PAGO set nombre = $1',
    'INSERT INTO nexa_conversaciones (id) VALUES ($1)',
  ])('reconoce «%s»', (sql) => {
    expect(tocaTablaAislada(sql)).toBe(true);
  });

  it.each([
    'SELECT 1',
    'SELECT * FROM usuario_roles WHERE usuario_id = $1',
    'SELECT * FROM anuncios_curso',
    'SELECT cursos_ids FROM preferencias_notificacion',
  ])('no confunde tablas parecidas: «%s»', (sql) => {
    expect(tocaTablaAislada(sql)).toBe(false);
  });
});

describe('UnidadDeTrabajo', () => {
  it('fija el colegio de la petición al abrir la transacción, local a ella', async () => {
    const { dataSource, enTransaccion } = fuente();
    await enPeticion(COLEGIO, () => new UnidadDeTrabajo(dataSource).ejecutar(() => Promise.resolve('ok')));

    expect(enTransaccion[0]).toEqual([
      `SELECT set_config('app.institucion_id', $1, true)`,
      [COLEGIO],
    ]);
  });

  it('sin sesión (colas, acceso) no fija nada', async () => {
    const { dataSource, enTransaccion } = fuente();
    await enPeticion(null, () => new UnidadDeTrabajo(dataSource).ejecutar(() => Promise.resolve('ok')));
    expect(enTransaccion).toEqual([]);
  });
});

describe('BaseDeDatosPostgres y la RLS', () => {
  it('con sesión, una lectura suelta de una tabla aislada va en transacción con el colegio', async () => {
    const { dataSource, enTransaccion, sueltas } = fuente();
    const bd = new BaseDeDatosPostgres(new UnidadDeTrabajo(dataSource));

    await enPeticion(COLEGIO, () => bd.consultar('SELECT id FROM usuarios WHERE id = $1', ['x']));

    expect(sueltas).toEqual([]);
    expect(enTransaccion.map(([sql]) => sql)).toEqual([
      `SELECT set_config('app.institucion_id', $1, true)`,
      'SELECT id FROM usuarios WHERE id = $1',
    ]);
  });

  it('una sentencia que no toca tablas aisladas no paga la transacción', async () => {
    const { dataSource, enTransaccion, sueltas } = fuente();
    const bd = new BaseDeDatosPostgres(new UnidadDeTrabajo(dataSource));

    await enPeticion(COLEGIO, () => bd.consultar('SELECT * FROM matriculas WHERE id = $1', ['x']));

    expect(enTransaccion).toEqual([]);
    expect(sueltas).toHaveLength(1);
  });

  it('sin sesión no envuelve nada: el inicio de sesión busca el usuario sin colegio', async () => {
    const { dataSource, enTransaccion, sueltas } = fuente();
    const bd = new BaseDeDatosPostgres(new UnidadDeTrabajo(dataSource));

    await enPeticion(null, () => bd.uno('SELECT * FROM usuarios WHERE email = $1', ['a@b.pe']));

    expect(enTransaccion).toEqual([]);
    expect(sueltas).toHaveLength(1);
  });

  it('dentro de una transacción reutiliza el colegio que ya fijó la unidad de trabajo', async () => {
    const { dataSource, enTransaccion } = fuente();
    const uow = new UnidadDeTrabajo(dataSource);
    const bd = new BaseDeDatosPostgres(uow);

    await enPeticion(COLEGIO, () =>
      uow.ejecutar(async () => {
        await bd.ejecutar('UPDATE usuarios SET nombres = $1', ['Ana']);
        await bd.consultar('SELECT * FROM cursos');
      }),
    );

    const fijados = enTransaccion.filter(([sql]) => sql.includes('set_config'));
    expect(fijados).toHaveLength(1);
    expect(enTransaccion).toHaveLength(3);
  });
});
