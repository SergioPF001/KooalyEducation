import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto';
import type { ValueTransformer } from 'typeorm';

/**
 * Cifrado en reposo de los datos personales: DNI, teléfono, dirección y
 * observaciones de salud (este último, «dato sensible» de la Ley 29733).
 *
 * AES-256-GCM, con la clave derivada de SECRETOS_CLAVE —la misma raíz que las
 * llaves de la pasarela, con otro dominio—. Un volcado de la base, un respaldo
 * extraviado o una consulta que se cuele ya no exponen esos campos en claro.
 *
 * El DNI además lleva una **huella** (HMAC): el cifrado es aleatorio, así que
 * dos cifrados del mismo número no se parecen, y la huella es lo que deja
 * seguir comprobando que un documento no esté repetido sin descifrar nada.
 *
 * Leer es tolerante: un valor sin el prefijo `d1.` se devuelve tal cual. Así
 * conviven los datos ya cifrados con los que aún no pasaron por la migración
 * o los que siembran las semillas, y ninguna pantalla se rompe en el medio.
 */

const PREFIJO = 'd1';
const SOBRE = /^d1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$/;

let derivadas: { raiz: string; datos: Buffer; huella: Buffer } | null = null;

/* Se lee del entorno al usarse y no al importar: la CLI de migraciones y la
   aplicación lo cargan en momentos distintos. */
function claves(): { datos: Buffer; huella: Buffer } {
  const raiz = process.env.SECRETOS_CLAVE ?? process.env.JWT_SECRETO;
  if (!raiz) {
    throw new Error('Falta SECRETOS_CLAVE: sin ella no se pueden cifrar los datos personales');
  }
  if (derivadas?.raiz !== raiz) {
    const derivar = (uso: string) =>
      createHash('sha256').update(`kooaly:${uso}:v1:${raiz}`).digest();
    derivadas = { raiz, datos: derivar('datos-personales'), huella: derivar('huella-documento') };
  }
  return derivadas;
}

export function estaCifrado(valor: string): boolean {
  return SOBRE.test(valor);
}

export function cifrarDato(enClaro: string): string;
export function cifrarDato(enClaro: string | null | undefined): string | null;
export function cifrarDato(enClaro: string | null | undefined): string | null {
  if (enClaro === null || enClaro === undefined) return null;
  /* Idempotente: volver a guardar una entidad leída no cifra dos veces. */
  if (estaCifrado(enClaro)) return enClaro;
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', claves().datos, iv);
  const contenido = Buffer.concat([cifrador.update(enClaro, 'utf8'), cifrador.final()]);
  return [
    PREFIJO,
    iv.toString('base64url'),
    cifrador.getAuthTag().toString('base64url'),
    contenido.toString('base64url'),
  ].join('.');
}

export function descifrarDato(valor: string): string;
export function descifrarDato(valor: string | null | undefined): string | null;
export function descifrarDato(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) return null;
  if (!estaCifrado(valor)) return valor;
  const [, iv, etiqueta, contenido] = valor.split('.');
  const descifrador = createDecipheriv(
    'aes-256-gcm',
    claves().datos,
    Buffer.from(iv, 'base64url'),
  );
  /* Una etiqueta que no cuadra —otra clave, un valor manipulado— lanza: es
     preferible a devolver vacío y que un guardado posterior pise el dato. */
  descifrador.setAuthTag(Buffer.from(etiqueta, 'base64url'));
  return Buffer.concat([
    descifrador.update(Buffer.from(contenido, 'base64url')),
    descifrador.final(),
  ]).toString('utf8');
}

/** La huella del documento, para la unicidad y la búsqueda exacta. */
export function huellaDocumento(tipo: string, numero: string): string;
export function huellaDocumento(
  tipo: string | null | undefined,
  numero: string | null | undefined,
): string | null;
export function huellaDocumento(
  tipo: string | null | undefined,
  numero: string | null | undefined,
): string | null {
  if (!tipo || !numero) return null;
  return createHmac('sha256', claves().huella)
    .update(`${tipo}:${numero.trim().toUpperCase()}`)
    .digest('hex');
}

/**
 * Para las columnas de las entidades: cifra al guardar y descifra al leer.
 *
 * En una búsqueda TypeORM también pasa por aquí los operadores (`IsNull()`,
 * `Not(...)`): lo que no es texto sigue de largo sin tocarse.
 */
export const columnaCifrada: ValueTransformer = {
  to: (valor: unknown) => (typeof valor === 'string' ? cifrarDato(valor) : valor),
  from: (valor: unknown) => (typeof valor === 'string' ? descifrarDato(valor) : valor),
};
