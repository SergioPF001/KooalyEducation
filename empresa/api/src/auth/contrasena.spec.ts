import { exigirContrasenaFuerte } from './contrasena';

describe('exigirContrasenaFuerte', () => {
  it.each([
    ['Password123', ''],
    ['Contraseña2026', ''],
    ['kooaly202600', ''],
    ['aaaaaaaaa1', ''],
    ['1111122222a', ''],
    ['sergiotorres99', 'sergio.torres@colegio.pe'],
  ])('rechaza %s', (contrasena, email) => {
    expect(() => exigirContrasenaFuerte(contrasena, email)).toThrow('muy fácil de adivinar');
  });

  it.each(['mesa verde 42 lluvia', 'xOt9-trebol-7Qp', 'Cliente.2029w'])('acepta %s', (contrasena) => {
    expect(() => exigirContrasenaFuerte(contrasena, 'ana@colegio.pe')).not.toThrow();
  });
});
