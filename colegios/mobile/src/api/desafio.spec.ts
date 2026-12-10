import { createHash } from 'node:crypto';
import { conDesafio, resolverDesafio } from './desafio';
import { sha256Hex } from './sha256';

jest.mock('./config', () => ({ API_URL: 'http://api.test/api/v1', ORIGEN_API: 'http://api.test' }));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'x',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(async () => null),
  deleteItemAsync: jest.fn(),
}));

const BASE = 'http://api.test/api/v1';
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
const deNode = (texto: string) => createHash('sha256').update(texto).digest('hex');

let fetchFalso: jest.Mock<Promise<Response>, [string, RequestInit?]>;
beforeEach(() => {
  fetchFalso = jest.fn();
  globalThis.fetch = fetchFalso as unknown as typeof fetch;
});

describe('sha256Hex', () => {
  it.each(['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(1000), 'ñandú 🌎', 'sal?expira=1761000000' + 49_999])(
    'coincide con el de Node (%#)',
    (texto) => {
      expect(sha256Hex(texto)).toBe(deNode(texto));
    },
  );
});

describe('resolverDesafio', () => {
  it('encuentra el número que da el hash pedido', () => {
    const sal = `abc?expira=${Math.floor(Date.now() / 1000) + 600}`;
    const solucion = resolverDesafio({
      algoritmo: 'SHA-256',
      desafio: deNode(sal + 4321),
      maximo: 5000,
      sal,
      firma: 'f',
    });
    expect(JSON.parse(atob(solucion))).toEqual({ desafio: deNode(sal + 4321), numero: 4321, sal, firma: 'f' });
  });

  it('si no está dentro del máximo, avisa en lugar de colgarse', () => {
    expect(() =>
      resolverDesafio({ algoritmo: 'SHA-256', desafio: 'x'.repeat(64), maximo: 10, sal: 's', firma: 'f' }),
    ).toThrow('verificación de seguridad');
  });
});

describe('conDesafio', () => {
  it('reintenta una sola vez cuando el servidor rechaza el desafío por vencido', async () => {
    let intentos = 0;
    fetchFalso.mockImplementation(async (url) => {
      if (url === `${BASE}/auth/desafio`) return json({ activo: false });
      return ++intentos === 1
        ? json({ codigo: 'DATOS_INVALIDOS', mensaje: 'venció', peticionId: null, detalles: { campo: 'desafio' } }, 400)
        : json({ ok: true });
    });

    const respuesta = await conDesafio('/auth/iniciar-sesion', { email: 'a@b.pe', contrasena: 'x' });

    expect(respuesta.ok).toBe(true);
    expect(fetchFalso.mock.calls.filter(([u]) => u === `${BASE}/auth/iniciar-sesion`)).toHaveLength(2);
  });

  it('otros errores salen tal cual, sin reintento', async () => {
    fetchFalso.mockImplementation(async (url) =>
      url === `${BASE}/auth/desafio`
        ? json({ activo: false })
        : json({ codigo: 'NO_AUTORIZADO', mensaje: 'Credenciales inválidas', peticionId: null }, 401),
    );

    await expect(conDesafio('/auth/iniciar-sesion', { email: 'a@b.pe', contrasena: 'x' })).rejects.toMatchObject({
      codigo: 'NO_AUTORIZADO',
    });
    expect(fetchFalso.mock.calls.filter(([u]) => u === `${BASE}/auth/iniciar-sesion`)).toHaveLength(1);
  });

  it('la ruta pública no lleva token y sí el desafío resuelto', async () => {
    const sal = `abc?expira=${Math.floor(Date.now() / 1000) + 600}`;
    fetchFalso.mockImplementation(async (url) =>
      url === `${BASE}/auth/desafio`
        ? json({ algoritmo: 'SHA-256', desafio: deNode(sal + 12), maximo: 100, sal, firma: 'f' })
        : json({ ok: true }),
    );

    await conDesafio('/auth/recuperar', { email: 'a@b.pe' });

    const [, init] = fetchFalso.mock.calls.find(([u]) => u === `${BASE}/auth/recuperar`)!;
    expect(init?.headers).not.toHaveProperty('Authorization');
    expect(JSON.parse(atob((JSON.parse(String(init?.body)) as { desafio: string }).desafio)).numero).toBe(12);
  });
});
