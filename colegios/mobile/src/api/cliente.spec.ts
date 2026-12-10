import * as SecureStore from 'expo-secure-store';
import { alCambiarSesion, pedir, refrescar, type UsuarioSesion } from './cliente';
import { ErrorApi } from './errores';
import { borrarTokens, guardarTokens } from './tokens';

/* La URL sale de `expo-constants` en desarrollo; acá se fija una. */
jest.mock('./config', () => ({ API_URL: 'http://api.test/api/v1', ORIGEN_API: 'http://api.test' }));

/* El almacén cifrado del teléfono, en memoria. */
jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'despues-del-primer-desbloqueo',
    setItemAsync: jest.fn(async (clave: string, valor: string) => void datos.set(clave, valor)),
    getItemAsync: jest.fn(async (clave: string) => datos.get(clave) ?? null),
    deleteItemAsync: jest.fn(async (clave: string) => void datos.delete(clave)),
  };
});

const BASE = 'http://api.test/api/v1';

const usuario: UsuarioSesion = {
  id: 'u-1',
  email: 'ana@colegio.pe',
  nombres: 'Ana',
  apellidos: 'Pérez',
  avatarUrl: null,
  roles: ['alumno'],
  debeCambiarContrasena: false,
  superAdmin: false,
};

const par = (n: number) => ({
  tokenAcceso: `acceso-${n}`,
  tokenRefresco: `refresco-${n}`,
  expiraAccesoEn: 900,
});

const json = (cuerpo: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', ...headers } });

const renovado = (n: number) => json({ ...par(n), usuario, expiraRefrescoEn: '2026-11-20T00:00:00Z' });

let fetchFalso: jest.Mock<Promise<Response>, [string, RequestInit?]>;
let avisos: (UsuarioSesion | null)[];
let soltar: () => void;

const llamadasA = (ruta: string) => fetchFalso.mock.calls.filter(([url]) => url === `${BASE}${ruta}`);
const cabecerasDe = (i: number) => (fetchFalso.mock.calls[i]?.[1]?.headers ?? {}) as Record<string, string>;

beforeEach(async () => {
  await borrarTokens();
  jest.clearAllMocks();
  fetchFalso = jest.fn();
  globalThis.fetch = fetchFalso as unknown as typeof fetch;
  avisos = [];
  soltar = alCambiarSesion((u) => avisos.push(u));
});

afterEach(() => soltar());

describe('pedir con sesión vigente', () => {
  beforeEach(async () => {
    await guardarTokens(par(1));
  });

  it('manda el token de acceso y se identifica como app', async () => {
    fetchFalso.mockResolvedValue(json({ cursos: 2 }));

    await expect(pedir('/cursos')).resolves.toEqual({ cursos: 2 });
    expect(cabecerasDe(0)).toMatchObject({ Authorization: 'Bearer acceso-1', 'X-Cliente': 'movil' });
  });

  it('una ruta pública no lleva el token', async () => {
    fetchFalso.mockResolvedValue(json({ ok: true }));

    await pedir('/auth/recuperar', { metodo: 'POST', cuerpo: { email: 'a@b.pe' }, publica: true });

    expect(cabecerasDe(0)).not.toHaveProperty('Authorization');
  });

  it('204 devuelve undefined y un 200 vacío, null', async () => {
    fetchFalso.mockResolvedValueOnce(new Response(null, { status: 204 }));
    fetchFalso.mockResolvedValueOnce(new Response('', { status: 200 }));

    await expect(pedir('/a')).resolves.toBeUndefined();
    await expect(pedir('/b')).resolves.toBeNull();
  });

  it('un 200 con HTML (portal cautivo del wifi) es ERROR_INTERNO y no un SyntaxError', async () => {
    fetchFalso.mockResolvedValue(new Response('<html>Inicia sesión en la red</html>', { status: 200 }));

    const error = await pedir('/cursos').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ codigo: 'ERROR_INTERNO', estado: 200 });
  });

  it('sin red lanza SIN_CONEXION', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Network request failed'));
    await expect(pedir('/cursos')).rejects.toMatchObject({ codigo: 'SIN_CONEXION', estado: 0 });
  });

  it('ante un 401 renueva, guarda el par nuevo y repite con el token nuevo', async () => {
    let intentos = 0;
    fetchFalso.mockImplementation(async (url) => {
      if (url === `${BASE}/auth/refrescar`) return renovado(2);
      return ++intentos === 1
        ? json({ codigo: 'NO_AUTORIZADO', mensaje: 'vencido', peticionId: null }, 401)
        : json({ ok: true });
    });

    await expect(pedir('/cursos')).resolves.toEqual({ ok: true });

    const repetida = fetchFalso.mock.calls.at(-1)?.[1]?.headers as Record<string, string>;
    expect(repetida.Authorization).toBe('Bearer acceso-2');
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'kooaly.sesion.refresco',
      'refresco-2',
      expect.anything(),
    );
    expect(avisos).toEqual([usuario]);
  });
});

describe('renovación anticipada (la app vuelve del segundo plano con el acceso vencido)', () => {
  beforeEach(async () => {
    /* Solo el refresco en el almacén, como al abrir la app: el acceso vive
       en memoria y no sobrevive al cierre. */
    await SecureStore.setItemAsync('kooaly.sesion.refresco', 'refresco-guardado');
  });

  it('renueva antes de pedir, sin gastar un 401', async () => {
    fetchFalso.mockImplementation(async (url) =>
      url === `${BASE}/auth/refrescar` ? renovado(5) : json({ ok: true }),
    );

    await pedir('/cursos');

    expect(fetchFalso.mock.calls.map(([url]) => url)).toEqual([`${BASE}/auth/refrescar`, `${BASE}/cursos`]);
    expect(cabecerasDe(1).Authorization).toBe('Bearer acceso-5');
  });

  it('tres pantallas a la vez piden un solo refresco (el backend revoca si ve el token rotado)', async () => {
    fetchFalso.mockImplementation(async (url) => {
      if (url === `${BASE}/auth/refrescar`) {
        await new Promise((r) => setTimeout(r, 5));
        return renovado(3);
      }
      return json({ ok: url });
    });

    await Promise.all([pedir('/a'), pedir('/b'), pedir('/c')]);

    expect(llamadasA('/auth/refrescar')).toHaveLength(1);
  });

  it('si el servidor da la sesión por muerta, borra los tokens y avisa', async () => {
    fetchFalso.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(pedir('/cursos')).rejects.toMatchObject({ codigo: 'NO_AUTORIZADO', estado: 401 });
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('kooaly.sesion.refresco', expect.anything());
    expect(avisos).toEqual([null]);
    expect(llamadasA('/cursos')).toHaveLength(0);
  });

  it('sin red no cierra la sesión de nadie: informa y conserva el refresco', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Network request failed'));

    await expect(pedir('/cursos')).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    await expect(SecureStore.getItemAsync('kooaly.sesion.refresco')).resolves.toBe('refresco-guardado');
  });

  it('un 5xx al renovar se informa sin borrar la sesión', async () => {
    fetchFalso.mockResolvedValue(json({ codigo: 'DEPENDENCIA_CAIDA', mensaje: 'Redis', peticionId: null }, 503));

    await expect(refrescar()).rejects.toMatchObject({ codigo: 'DEPENDENCIA_CAIDA', estado: 503 });
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });
});

describe('refrescar sin sesión guardada', () => {
  it('devuelve null sin tocar la red', async () => {
    await expect(refrescar()).resolves.toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
