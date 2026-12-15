import { esquema } from '../config';
import { modoDePago } from './izipay';

const claves = (modo: 'test' | 'prod') => ({
  IZIPAY_USUARIO: '12345678',
  IZIPAY_CONTRASENA: `${modo}password_abc`,
  IZIPAY_CLAVE_PUBLICA: modo === 'test' ? '12345678:testpublickey_abc' : '12345678:publickey_abc',
  IZIPAY_CLAVE_HMAC: 'abc',
});
const base = { NODE_ENV: 'production', DB_USER: 'u', DB_PASSWORD: 'p', PAGOS_MODO: 'izipay' };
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
