import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

const PREFIJO = 'v1.';
const derivar = (clave: string, uso: string) =>
  Buffer.from(hkdfSync('sha256', clave, 'kooaly-empresa', uso, 32));

/**
 * Cifra un secreto que hay que poder volver a leer (AES-256-GCM). Las
 * contraseñas y los tokens de sesión no pasan por aquí: esos solo se comparan,
 * así que se guardan como huella y nadie puede recuperarlos.
 */
export function cifrar(texto: string, clave: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', derivar(clave, 'cifrado'), iv);
  const cuerpo = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return PREFIJO + Buffer.concat([iv, c.getAuthTag(), cuerpo]).toString('base64url');
}

export function descifrar(guardado: string, clave: string): string {
  // Lo anterior al cifrado sigue en claro: solo hay en bases de desarrollo.
  if (!guardado.startsWith(PREFIJO)) return guardado;
  const datos = Buffer.from(guardado.slice(PREFIJO.length), 'base64url');
  const d = createDecipheriv('aes-256-gcm', derivar(clave, 'cifrado'), datos.subarray(0, 12));
  d.setAuthTag(datos.subarray(12, 28));
  return Buffer.concat([d.update(datos.subarray(28)), d.final()]).toString('utf8');
}

/** Siempre igual para el mismo texto: reconoce un repetido sin descifrar nada. */
export const huellaDe = (texto: string, clave: string) =>
  createHmac('sha256', derivar(clave, 'huella')).update(texto, 'utf8').digest('hex');
