import { BadRequestException } from '@nestjs/common';

/** Lo primero que prueba quien ataca, aunque lleve números y llegue a diez caracteres. */
const COMUNES = new Set(
  `password passwords passwort contrasena contrasenia contrasea clave miclave claves secreto secreta admin administrador
   administrator root usuario user qwerty qwertyuiop qwertyui asdfgh asdfghjkl zxcvbnm abcdef abcdefg abcdefgh abcdefghi
   abcdefghij iloveyou tequiero teamo bienvenido bienvenida welcome letmein futbol football barcelona peru lima colegio
   escuela kooaly kooalyedu koala princesa estrella hola holahola prueba pruebas test testing temporal cambiar cambiame
   monkey dragon sunshine master superman batman pokemon naruto qazwsx qazwsxedc`.split(/\s+/),
);

/** El formato (largo, letras y números) lo revisa el DTO; esto, que no sea una adivinanza. */
export function exigirContrasenaFuerte(contrasena: string, email = ''): void {
  const plano = contrasena.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const letras = plano.replace(/[^a-z]/g, '');
  const usuario = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const obvia =
    COMUNES.has(letras) ||
    new Set(plano).size < 5 ||
    (usuario.length >= 4 && (letras === usuario || letras === usuario + usuario));
  if (obvia)
    throw new BadRequestException(
      'Esa contraseña es muy fácil de adivinar. Usa una frase o una combinación propia.',
    );
}
