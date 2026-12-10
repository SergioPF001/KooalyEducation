import { RecursosInstitucionService } from './recursos-institucion.service';
import type { BaseDeDatos } from '../database/base-de-datos';
import type { Actor } from './actor';
import { DatosInvalidos, SinPermiso } from '../common/errores/errores-dominio';

const PROPIO = '00000000-0000-4000-8000-000000000001';
const AJENO = '00000000-0000-4000-8000-000000000002';
const actor = {
  institucionId: 'institucion-1',
  roles: ['admin'],
  superAdmin: true,
} as unknown as Actor;

describe('RecursosInstitucionService', () => {
  const consultar = jest.fn(
    (_sql: string, [ids, institucion]: [string[], string]) =>
      Promise.resolve(
        institucion === 'institucion-1'
          ? ids.filter((id) => id === PROPIO).map((id) => ({ id }))
          : [],
      ),
  );
  const recursos = new RecursosInstitucionService({
    consultar,
  } as unknown as BaseDeDatos);
  beforeEach(() => consultar.mockClear());

  it('permite el recurso del colegio y agrupa identificadores repetidos', async () => {
    await expect(
      recursos.exigir(actor, 'alumno', [PROPIO, PROPIO]),
    ).resolves.toBeUndefined();
    expect(consultar.mock.calls[0][1]).toEqual([[PROPIO], 'institucion-1']);
  });

  it.each(['alumno', 'comprobante', 'asignacion', 'usuario'] as const)(
    'rechaza un %s de otra institución incluso al superadmin',
    async (tipo) => {
      await expect(
        recursos.exigir(actor, tipo, [AJENO]),
      ).rejects.toBeInstanceOf(SinPermiso);
    },
  );

  it('rechaza todo el lote si incluye un solo id ajeno', async () => {
    await expect(
      recursos.exigir(actor, 'matricula', [PROPIO, AJENO]),
    ).rejects.toBeInstanceOf(SinPermiso);
  });

  it.each(["' OR 1=1 --", -1, {}, ['otro']])(
    'rechaza identificador no UUID antes de consultar',
    async (id) => {
      await expect(
        recursos.exigir(actor, 'usuario', [id]),
      ).rejects.toBeInstanceOf(DatosInvalidos);
      expect(consultar).not.toHaveBeenCalled();
    },
  );
});
