import { ServicioContrasenas } from './servicio-contrasenas';

describe('ServicioContrasenas', () => {
  const servicio = new ServicioContrasenas();

  describe('contraseñas', () => {
    it('cifra y comprueba la misma contraseña', async () => {
      const hash = await servicio.cifrar('una-contrasena-larga');
      await expect(
        servicio.comprobar('una-contrasena-larga', hash),
      ).resolves.toBe(true);
    });

    it('rechaza una contraseña distinta', async () => {
      const hash = await servicio.cifrar('una-contrasena-larga');
      await expect(servicio.comprobar('otra-cosa', hash)).resolves.toBe(false);
    });

    it('produce hashes distintos para la misma contraseña', async () => {
      // Cada hash lleva su propia sal: dos cuentas con la misma contraseña no
      // deben tener el mismo hash, o un volcado revelaría cuáles coinciden.
      const a = await servicio.cifrar('repetida');
      const b = await servicio.cifrar('repetida');
      expect(a).not.toBe(b);
    });

    it('usa Argon2id, no otro algoritmo', async () => {
      // El algoritmo es un parámetro de seguridad: si una actualización de la
      // dependencia cambiara el valor por defecto, esta prueba lo detiene.
      const hash = await servicio.cifrar('cualquiera');
      expect(hash.startsWith('$argon2id$')).toBe(true);
    });

    it('devuelve false ante un hash corrupto en vez de estallar', async () => {
      // Un error aquí se traduciría en un 500 que revela que el usuario existe.
      await expect(servicio.comprobar('x', 'no-es-un-hash')).resolves.toBe(
        false,
      );
      await expect(servicio.comprobar('x', '')).resolves.toBe(false);
    });
  });

  describe('tokens de refresco', () => {
    it('genera tokens distintos cada vez', () => {
      const vistos = new Set(
        Array.from({ length: 100 }, () => servicio.generarTokenRefresco()),
      );
      expect(vistos.size).toBe(100);
    });

    it('genera tokens con entropía suficiente', () => {
      // 32 bytes en base64url son 43 caracteres.
      expect(servicio.generarTokenRefresco()).toHaveLength(43);
    });

    it('la huella es estable y distinta del token', () => {
      const token = servicio.generarTokenRefresco();
      const huella = servicio.huella(token);

      expect(huella).toBe(servicio.huella(token));
      expect(huella).not.toBe(token);
      expect(huella).toHaveLength(64);
    });

    it('dos tokens distintos no comparten huella', () => {
      const a = servicio.huella(servicio.generarTokenRefresco());
      const b = servicio.huella(servicio.generarTokenRefresco());
      expect(a).not.toBe(b);
    });
  });

  describe('sonIguales', () => {
    it('compara correctamente', () => {
      expect(servicio.sonIguales('abc', 'abc')).toBe(true);
      expect(servicio.sonIguales('abc', 'abd')).toBe(false);
    });

    it('no estalla con longitudes distintas', () => {
      // `timingSafeEqual` lanza si los búferes miden distinto.
      expect(servicio.sonIguales('corto', 'mucho-mas-largo')).toBe(false);
    });
  });
});
