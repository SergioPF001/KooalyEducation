import { cifrar, descifrar, huellaDe } from './cifrado';

const CLAVE = 'una-clave-de-pruebas-de-32-caracteres-o-mas';

describe('cifrado de tokens', () => {
  it('vuelve a leer lo cifrado y nunca lo escribe igual', () => {
    const a = cifrar('token-de-tarjeta', CLAVE);
    expect(a).not.toContain('token-de-tarjeta');
    expect(cifrar('token-de-tarjeta', CLAVE)).not.toBe(a);
    expect(descifrar(a, CLAVE)).toBe('token-de-tarjeta');
  });

  it('con otra clave o alterado no se lee', () => {
    const a = cifrar('token-de-tarjeta', CLAVE);
    expect(() => descifrar(a, CLAVE + 'x')).toThrow();
    expect(() => descifrar(a.slice(0, -2) + (a.endsWith('AA') ? 'BB' : 'AA'), CLAVE)).toThrow();
  });

  it('la huella reconoce un token repetido sin revelarlo', () => {
    expect(huellaDe('t', CLAVE)).toBe(huellaDe('t', CLAVE));
    expect(huellaDe('t', CLAVE)).not.toBe(huellaDe('t', CLAVE + 'x'));
  });
});
