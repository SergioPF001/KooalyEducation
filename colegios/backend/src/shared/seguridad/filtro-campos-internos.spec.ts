import { quitarInternos } from './filtro-campos-internos';

class UsuarioEntidad {
  id = 'u-1';
  email = 'ana@colegio.pe';
  hashContrasena = '$argon2id$v=19$...';
}

describe('quitarInternos', () => {
  it('quita el hash de una entidad devuelta entera por descuido', () => {
    expect(quitarInternos(new UsuarioEntidad())).toEqual({ id: 'u-1', email: 'ana@colegio.pe' });
  });

  it('los busca en cualquier nivel, también dentro de listas', () => {
    const respuesta = {
      pagina: [{ id: 'a', token_hash: 'x' }, { id: 'b' }],
      ajustes: { izipay: { izipay_clave_hmac: 'secreta', activo: true } },
    };
    expect(quitarInternos(respuesta)).toEqual({
      pagina: [{ id: 'a' }, { id: 'b' }],
      ajustes: { izipay: { activo: true } },
    });
  });

  it('deja pasar lo que sí debe llegar al cliente', () => {
    const respuesta = {
      contrasenaProvisional: 'Kx9-temporal',
      tokenRefresco: 'para-la-app',
      contrasenaGuardada: true,
    };
    expect(quitarInternos(respuesta)).toBe(respuesta);
  });

  it('sin nada que quitar devuelve la misma referencia (no copia respuestas grandes)', () => {
    const lista = Array.from({ length: 1000 }, (_, i) => ({ id: i, nombre: `n${i}` }));
    expect(quitarInternos(lista)).toBe(lista);
  });

  it('no toca el objeto original: los cachés en memoria siguen intactos', () => {
    const cacheado = { id: 'u', hash_contrasena: 'h' };
    quitarInternos(cacheado);
    expect(cacheado.hash_contrasena).toBe('h');
  });

  it.each([null, undefined, 'texto', 42, new Date(0), Buffer.from('pdf')])(
    'deja intactos valores que no son objetos de datos (%s)',
    (valor) => {
      expect(quitarInternos(valor)).toBe(valor);
    },
  );

  it('tolera estructuras muy profundas sin desbordar la pila', () => {
    let profundo: Record<string, unknown> = { hash_contrasena: 'h' };
    for (let i = 0; i < 1000; i++) profundo = { hijo: profundo };
    expect(() => quitarInternos(profundo)).not.toThrow();
  });
});
