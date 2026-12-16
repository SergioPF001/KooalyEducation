import { esquema } from '../config';
import { modoDePago } from './izipay';

const claves = (modo: 'test' | 'prod') => ({
  IZIPAY_USUARIO: '12345678',
  IZIPAY_CONTRASENA: `${modo}password_abc`,
  IZIPAY_CLAVE_PUBLICA: modo === 'test' ? '12345678:testpublickey_abc' : '12345678:publickey_abc',
  IZIPAY_CLAVE_HMAC: 'abc',
});
const base = {
  NODE_ENV: 'production',
  DB_USER: 'u',
  DB_PASSWORD: 'p',
  DB_DUENO_USUARIO: 'dueno',
  DB_DUENO_CONTRASENA: 'p',
  CIFRADO_CLAVE: 'x'.repeat(32),
  PAGOS_MODO: 'izipay',
};
const errores = (extra: Record<string, string>) =>
  esquema.safeParse({ ...base, ...extra }).error?.issues.map((i) => i.message) ?? [];

describe('claves de Izipay', () => {
  it('acepta las cuatro de TEST o las cuatro de producción', () => {
    expect(errores(claves('test'))).toEqual([]);
    expect(errores(claves('prod'))).toEqual([]);
  });

  it('no arranca con claves de modos mezclados ni de otra tienda', () => {
    expect(
      errores({ ...claves('prod'), IZIPAY_CLAVE_PUBLICA: claves('test').IZIPAY_CLAVE_PUBLICA })[0],
    ).toMatch(/modos distintos/);
    expect(errores({ ...claves('test'), IZIPAY_USUARIO: '99999999' })[0]).toMatch(/no es de la tienda/);
  });
});

describe('modoDePago', () => {
  const config = {
    PAGOS_MODO: 'izipay' as const,
    esProduccion: true,
    izipayEnPrueba: true,
    cuentasPrueba: ['pruebas@kooalyedu.com'],
  };

  it('con claves de TEST en producción, solo las cuentas de prueba llegan al formulario', () => {
    expect(modoDePago(config, 'Pruebas@kooalyedu.com')).toBe('izipay');
    expect(modoDePago(config, 'cliente@colegio.pe')).toBe('inactivo');
    expect(modoDePago({ ...config, cuentasPrueba: [] }, 'cliente@colegio.pe')).toBe('inactivo');
  });

  it('con claves de producción, o en desarrollo, no distingue cuentas', () => {
    expect(modoDePago({ ...config, izipayEnPrueba: false }, 'cliente@colegio.pe')).toBe('izipay');
    expect(modoDePago({ ...config, esProduccion: false }, 'cliente@colegio.pe')).toBe('izipay');
  });
});

describe('tarjetas guardadas', () => {
  it('no se ofrecen hasta que Izipay active el pago con token', () => {
    const leer = (extra: Record<string, string>) =>
      esquema.parse({ ...base, ...claves('prod'), ...extra }).IZIPAY_TARJETAS_GUARDADAS;
    expect(leer({})).toBe(false);
    expect(leer({ IZIPAY_TARJETAS_GUARDADAS: 'true' })).toBe(true);
  });
});

describe('base de datos en producción', () => {
  it('exige un rol propio para la API, distinto del dueño, y la clave de cifrado', () => {
    expect(errores({ ...claves('prod'), DB_USER: 'dueno' })[0]).toMatch(/dueña de las tablas/);
    expect(errores({ ...claves('prod'), CIFRADO_CLAVE: '' }).length).toBeGreaterThan(0);
    expect(errores({ ...claves('prod'), DB_DUENO_USUARIO: '' }).length).toBeGreaterThan(0);
  });
});
