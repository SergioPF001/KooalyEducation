import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';

/**
 * Campos que no salen nunca del servidor, en ninguna respuesta.
 *
 * Hoy ningún endpoint los devuelve: cada uno arma su respuesta a mano. Esto
 * es la red para el día en que alguien devuelva una entidad entera —un
 * `return usuario`— y, con ella, el hash de la contraseña. Lista exacta y no
 * por patrón: `contrasenaProvisional` sí debe llegar al administrador que
 * crea la cuenta, y `tokenRefresco` a la app móvil al iniciar sesión.
 */
const INTERNOS = new Set([
  'hashContrasena',
  'hash_contrasena',
  'tokenHash',
  'token_hash',
  'izipayContrasena',
  'izipay_contrasena',
  'izipayClaveHmac',
  'izipay_clave_hmac',
  'docNumeroHuella',
  'doc_numero_huella',
]);

const PROFUNDIDAD_MAXIMA = 32;

function esObjetoPlano(valor: object): boolean {
  const prototipo: unknown = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

/**
 * Devuelve el valor sin los campos internos. Copia solo lo que cambia: una
 * respuesta sin nada que quitar sale como entró, sin duplicarse en memoria.
 * Las entidades de TypeORM tienen su propia clase y también se revisan.
 */
export function quitarInternos(valor: unknown, profundidad = 0): unknown {
  if (valor === null || typeof valor !== 'object' || profundidad > PROFUNDIDAD_MAXIMA) {
    return valor;
  }
  if (Array.isArray(valor)) {
    let copia: unknown[] | null = null;
    valor.forEach((elemento, i) => {
      const limpio = quitarInternos(elemento, profundidad + 1);
      if (limpio !== elemento) (copia ??= [...(valor as unknown[])])[i] = limpio;
    });
    return copia ?? valor;
  }
  /* Archivos, buffers y fechas no son datos que revisar. */
  if (
    valor instanceof Date ||
    Buffer.isBuffer(valor) ||
    ArrayBuffer.isView(valor) ||
    typeof (valor as { pipe?: unknown }).pipe === 'function' ||
    typeof (valor as { getStream?: unknown }).getStream === 'function'
  ) {
    return valor;
  }
  /* Un `Map` o un `Set` no se serializa campo por campo: se deja como está. */
  if (!esObjetoPlano(valor) && Symbol.iterator in valor) return valor;

  let copia: Record<string, unknown> | null = null;
  for (const [clave, interior] of Object.entries(valor)) {
    if (INTERNOS.has(clave)) {
      copia ??= { ...(valor as Record<string, unknown>) };
      delete copia[clave];
      continue;
    }
    const limpio = quitarInternos(interior, profundidad + 1);
    if (limpio !== interior) {
      copia ??= { ...(valor as Record<string, unknown>) };
      copia[clave] = limpio;
    }
  }
  return copia ?? valor;
}

@Injectable()
export class FiltroCamposInternos implements NestInterceptor {
  intercept(contexto: ExecutionContext, siguiente: CallHandler): Observable<unknown> {
    if (contexto.getType() !== 'http') return siguiente.handle();
    return siguiente.handle().pipe(map((respuesta) => quitarInternos(respuesta)));
  }
}
