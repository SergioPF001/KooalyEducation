import 'reflect-metadata';
import { BloqueoIngreso, FALLOS_POR_CUENTA, FALLOS_POR_IP } from './bloqueo';

const ANA = 'ana@colegio.pe';
const fallar = (b: BloqueoIngreso, veces: number, ip: string, email: string) => {
  for (let i = 0; i < veces; i++) b.registrarFallo(ip, email);
};

describe('BloqueoIngreso', () => {
  afterEach(() => jest.useRealTimers());

  it('frena la cuenta desde la IP que falló, y solo desde esa IP', () => {
    const b = new BloqueoIngreso();
    fallar(b, FALLOS_POR_CUENTA - 1, '1.1.1.1', ANA);
    expect(() => b.exigirLibre('1.1.1.1', ANA)).not.toThrow();
    fallar(b, 1, '1.1.1.1', ' ANA@colegio.pe ');
    expect(() => b.exigirLibre('::ffff:1.1.1.1', ANA)).toThrow('Demasiados intentos fallidos');
    expect(() => b.exigirLibre('2.2.2.2', ANA)).not.toThrow();
  });

  it('no afecta a otras cuentas que entran desde la misma red', () => {
    const b = new BloqueoIngreso();
    fallar(b, FALLOS_POR_CUENTA, '1.1.1.1', ANA);
    expect(() => b.exigirLibre('1.1.1.1', 'luis@colegio.pe')).not.toThrow();
  });

  it('corta a la IP que recorre una lista de correos, sin tocar a las demás IP', () => {
    const b = new BloqueoIngreso();
    for (let i = 0; i < FALLOS_POR_IP; i++) b.registrarFallo('6.6.6.6', `correo${i}@colegio.pe`);
    expect(() => b.exigirLibre('6.6.6.6', ANA)).toThrow('Demasiados intentos fallidos');
    expect(() => b.exigirLibre('1.1.1.1', ANA)).not.toThrow();
  });

  it('entrar bien borra los fallos de esa cuenta, no los de la IP', () => {
    const b = new BloqueoIngreso();
    fallar(b, FALLOS_POR_CUENTA - 1, '1.1.1.1', ANA);
    b.limpiar('1.1.1.1', ANA);
    fallar(b, FALLOS_POR_CUENTA - 1, '1.1.1.1', ANA);
    expect(() => b.exigirLibre('1.1.1.1', ANA)).not.toThrow();

    for (let i = 0; i < FALLOS_POR_IP; i++) b.registrarFallo('6.6.6.6', `correo${i}@colegio.pe`);
    b.limpiar('6.6.6.6', 'propia@colegio.pe');
    expect(() => b.exigirLibre('6.6.6.6', 'propia@colegio.pe')).toThrow();
  });

  it('el bloqueo termina solo a los 15 minutos', () => {
    jest.useFakeTimers();
    const b = new BloqueoIngreso();
    fallar(b, FALLOS_POR_CUENTA, '1.1.1.1', ANA);
    jest.advanceTimersByTime(14 * 60_000);
    expect(() => b.exigirLibre('1.1.1.1', ANA)).toThrow('en 1 minuto.');
    jest.advanceTimersByTime(60_000);
    expect(() => b.exigirLibre('1.1.1.1', ANA)).not.toThrow();
  });
});
