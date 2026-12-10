import { Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { AppConfig } from '../config/config.module';

/**
 * Cifrado de secretos guardados en la base.
 *
 * Las llaves de una pasarela de pagos las carga el colegio desde el panel, así
 * que no pueden vivir en el `.env`; tampoco pueden quedar en claro en una
 * tabla, donde un respaldo o una consulta de soporte las expondría. Se cifran
 * con AES-256-GCM —que además detecta si alguien alteró el texto— y solo se
 * descifran en el momento de usarlas.
 */
@Injectable()
export class SecretosService {
  constructor(private readonly config: AppConfig) {}

  cifrar(enClaro: string): string {
    const iv = randomBytes(12);
    const cifrador = createCipheriv('aes-256-gcm', this.clave(), iv);
    const contenido = Buffer.concat([
      cifrador.update(enClaro, 'utf8'),
      cifrador.final(),
    ]);
    return [
      'v1',
      iv.toString('base64url'),
      cifrador.getAuthTag().toString('base64url'),
      contenido.toString('base64url'),
    ].join('.');
  }

  descifrar(sobre: string): string {
    const [version, iv, etiqueta, contenido] = sobre.split('.');
    if (version !== 'v1' || !iv || !etiqueta || !contenido) {
      throw new Error('Secreto cifrado con un formato desconocido');
    }
    const descifrador = createDecipheriv(
      'aes-256-gcm',
      this.clave(),
      Buffer.from(iv, 'base64url'),
    );
    descifrador.setAuthTag(Buffer.from(etiqueta, 'base64url'));
    return Buffer.concat([
      descifrador.update(Buffer.from(contenido, 'base64url')),
      descifrador.final(),
    ]).toString('utf8');
  }

  private clave(): Buffer {
    const secreto =
      this.config.get('SECRETOS_CLAVE') ?? this.config.get('JWT_SECRETO');
    return createHash('sha256')
      .update(`kooaly:secretos:v1:${secreto}`)
      .digest();
  }
}
