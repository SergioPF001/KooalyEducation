import * as SecureStore from 'expo-secure-store';
import { accesoPorVencer, borrarTokens, guardarTokens, leerRefresco, tokenAcceso } from './tokens';

jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'despues-del-primer-desbloqueo',
    setItemAsync: jest.fn(async (clave: string, valor: string) => void datos.set(clave, valor)),
    getItemAsync: jest.fn(async (clave: string) => datos.get(clave) ?? null),
    deleteItemAsync: jest.fn(async (clave: string) => void datos.delete(clave)),
  };
});

const par = { tokenAcceso: 'acceso', tokenRefresco: 'refresco', expiraAccesoEn: 900 };

beforeEach(async () => {
  await borrarTokens();
  jest.clearAllMocks();
});

afterEach(() => jest.useRealTimers());

it('el refresco va al almacén cifrado, solo de este dispositivo', async () => {
  await guardarTokens(par);

  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('kooaly.sesion.refresco', 'refresco', {
    keychainAccessible: 'despues-del-primer-desbloqueo',
  });
  await expect(leerRefresco()).resolves.toBe('refresco');
});

it('el acceso vive solo en memoria', async () => {
  await guardarTokens(par);

  expect(tokenAcceso()).toBe('acceso');
  expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith(expect.anything(), 'acceso', expect.anything());
});

it('si el almacén falla al guardar, no deja un acceso suelto con un refresco viejo en disco', async () => {
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('Keystore no disponible'));

  await expect(guardarTokens(par)).rejects.toThrow('Keystore');
  expect(tokenAcceso()).toBeNull();
});

describe('accesoPorVencer', () => {
  it('sin acceso, hay que renovar', () => {
    expect(accesoPorVencer()).toBe(true);
  });

  it('recién emitido no hace falta renovar', async () => {
    await guardarTokens(par);
    expect(accesoPorVencer()).toBe(false);
  });

  it('a menos de 30 s del vencimiento ya se renueva', async () => {
    jest.useFakeTimers({ now: new Date('2026-10-20T12:00:00Z') });
    await guardarTokens(par);

    jest.setSystemTime(new Date('2026-10-20T12:14:31Z'));
    expect(accesoPorVencer()).toBe(true);

    jest.setSystemTime(new Date('2026-10-20T12:14:29Z'));
    expect(accesoPorVencer()).toBe(false);
  });
});

it('borrar deja todo vacío', async () => {
  await guardarTokens(par);

  await borrarTokens();

  expect(tokenAcceso()).toBeNull();
  await expect(leerRefresco()).resolves.toBeNull();
});
