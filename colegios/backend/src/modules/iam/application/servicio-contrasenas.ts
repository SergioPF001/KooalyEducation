import { Injectable } from '@nestjs/common';
import { hash, verify, type Algorithm } from '@node-rs/argon2';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * `Algorithm.Argon2id`.
 *
 * Va como literal porque la librería lo declara como `const enum` ambiental y
 * `isolatedModules` no permite referenciarlo en tiempo de ejecución. Se deja
 * explícito, y no a la merced del valor por defecto, porque el algoritmo es un
 * parámetro de seguridad y no debe cambiar por una actualización de la
 * dependencia sin que nadie se entere.
 */
const ARGON2ID = 2 as Algorithm;

/**
 * Contraseñas y tokens.
 *
 * Argon2id y no bcrypt: resiste mejor el descifrado con GPU, que es justo la
 * herramienta con la que se atacan volcados de base de datos. Los parámetros
 * siguen la recomendación de OWASP —19 MiB de memoria y dos pasadas—; el coste
 * en memoria es lo que hace caro paralelizar el ataque.
 */
@Injectable()
export class ServicioContrasenas {
  private readonly opciones = {
    algorithm: ARGON2ID,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  };

  async cifrar(contrasena: string): Promise<string> {
    return hash(contrasena, this.opciones);
  }

  /**
   * Comprueba la contraseña.
   *
   * Un hash corrupto o de otro formato devuelve `false` en vez de estallar: un
   * error aquí se traduciría en un 500 que revela que el usuario existe.
   */
  async comprobar(contrasena: string, hashGuardado: string): Promise<boolean> {
    try {
      return await verify(hashGuardado, contrasena, this.opciones);
    } catch {
      return false;
    }
  }

  /**
   * Token de refresco: 32 bytes de azar criptográfico.
   *
   * No es un JWT a propósito. Un JWT es válido mientras no expire, y aquí hace
   * falta poder revocarlo al instante: el valor opaco obliga a consultar la
   * tabla, que es donde vive la revocación.
   */
  generarTokenRefresco(): string {
    return randomBytes(32).toString('base64url');
  }

  /**
   * Huella del token de refresco para guardarlo.
   *
   * SHA-256 y no Argon2: el token ya tiene 256 bits de entropía, así que no hay
   * nada que adivinar por fuerza bruta y el coste de Argon2 solo serviría para
   * hacer lento cada refresco. Lo que importa es que el valor en claro no esté
   * en la base.
   */
  huella(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** Comparación en tiempo constante, para no filtrar por cuánto tarda. */
  sonIguales(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }
}
