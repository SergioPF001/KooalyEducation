import { IsNull } from 'typeorm';
import {
  cifrarDato,
  columnaCifrada,
  descifrarDato,
  estaCifrado,
  huellaDocumento,
} from './cifrado-datos';

const original = process.env.SECRETOS_CLAVE;
beforeEach(() => {
  process.env.SECRETOS_CLAVE = 'clave-de-pruebas-suficientemente-larga-1234';
});
afterAll(() => {
  process.env.SECRETOS_CLAVE = original;
});

describe('cifrado de datos personales', () => {
  it('ida y vuelta conserva el dato, con acentos y emojis', () => {
    for (const dato of ['72345678', '+51 987 654 321', 'Av. Arequipa 1234, Miraflores', 'Asma 🌬️']) {
      const cifrado = cifrarDato(dato);
      expect(cifrado).not.toContain(dato);
      expect(estaCifrado(cifrado)).toBe(true);
      expect(descifrarDato(cifrado)).toBe(dato);
    }
  });

  it('dos cifrados del mismo dato no se parecen (IV aleatorio)', () => {
    expect(cifrarDato('72345678')).not.toBe(cifrarDato('72345678'));
  });

  it('no cifra dos veces: guardar una entidad leída deja el mismo sobre', () => {
    const una = cifrarDato('72345678');
    expect(cifrarDato(una)).toBe(una);
  });

  it('lee en claro lo que aún no se cifró (datos viejos, semillas)', () => {
    expect(descifrarDato('Jr. Junín 456')).toBe('Jr. Junín 456');
  });

  it('null y undefined se quedan en null', () => {
    expect(cifrarDato(null)).toBeNull();
    expect(cifrarDato(undefined)).toBeNull();
    expect(descifrarDato(null)).toBeNull();
  });

  it('con otra clave no devuelve basura: lanza', () => {
    const cifrado = cifrarDato('72345678');
    process.env.SECRETOS_CLAVE = 'otra-clave-totalmente-distinta-de-la-anterior';
    expect(() => descifrarDato(cifrado)).toThrow();
  });

  it('un sobre manipulado se detecta (GCM autentica)', () => {
    const cifrado = cifrarDato('72345678');
    const partes = cifrado.split('.');
    const ultimo = partes[3];
    partes[3] = (ultimo[0] === 'A' ? 'B' : 'A') + ultimo.slice(1);
    expect(() => descifrarDato(partes.join('.'))).toThrow();
  });
});

describe('huellaDocumento', () => {
  it('es determinista, para poder comprobar la unicidad', () => {
    expect(huellaDocumento('DNI', '72345678')).toBe(huellaDocumento('DNI', '72345678'));
  });

  it('ignora espacios y mayúsculas, como la normalización del alta', () => {
    expect(huellaDocumento('CE', ' ab123 ')).toBe(huellaDocumento('CE', 'AB123'));
  });

  it('el tipo cuenta: el mismo número en otro documento es otra persona', () => {
    expect(huellaDocumento('DNI', '123456789')).not.toBe(huellaDocumento('PASAPORTE', '123456789'));
  });

  it('no revela el número', () => {
    expect(huellaDocumento('DNI', '72345678')).not.toContain('72345678');
  });

  it('sin tipo o sin número no hay huella', () => {
    expect(huellaDocumento(null, '72345678')).toBeNull();
    expect(huellaDocumento('DNI', null)).toBeNull();
  });
});

describe('columnaCifrada', () => {
  it('deja pasar los operadores de búsqueda de TypeORM', () => {
    const operador = IsNull();
    expect(columnaCifrada.to(operador)).toBe(operador);
  });

  it('cifra al guardar y descifra al leer', () => {
    const guardado = columnaCifrada.to('987654321') as string;
    expect(estaCifrado(guardado)).toBe(true);
    expect(columnaCifrada.from(guardado)).toBe('987654321');
  });
});
