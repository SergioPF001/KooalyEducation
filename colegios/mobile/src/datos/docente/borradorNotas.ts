import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { NOTA_MAXIMA } from './calificaciones';

/**
 * Las notas que el docente escribió y todavía no guardó, en el teléfono:
 * `apps/portal-profesores/src/datos/borradorNotas.ts` con un archivo propio
 * en vez de `localStorage`.
 *
 * Una nota guardada ya no se puede cambiar, así que el docente las carga con
 * calma y pulsa «Guardar» al final. Hasta entonces quedan aquí: si cierra la
 * app o se le apaga el teléfono, al volver siguen donde las dejó.
 *
 *  · Un archivo por docente: en un teléfono compartido, cada uno ve lo suyo.
 *  · Por grupo —curso, sección y bimestre—, igual que la tabla.
 *  · Un grupo que no se toca en 30 días se descarta.
 *  · Si no se puede escribir, la tabla funciona igual, sin recuperar.
 */

/** Notas todavía no enviadas al servidor, por alumno y criterio. */
export type Borrador = Record<string, Record<string, number>>;

interface Grupo {
  notas: Borrador;
  actualizado: string;
}

interface Guardado {
  version: 1;
  grupos: Record<string, Grupo>;
}

const VIDA_MS = 30 * 24 * 60 * 60 * 1000;
const enWeb = Platform.OS === 'web';

const claveDe = (usuarioId: string) => `kooaly-notas-sin-guardar-${usuarioId.replace(/[^a-z0-9-]/gi, '')}`;

const esNota = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= NOTA_MAXIMA;

function leerTexto(usuarioId: string): string | null {
  if (enWeb) return globalThis.localStorage?.getItem(claveDe(usuarioId)) ?? null;
  const archivo = new File(Paths.document, `${claveDe(usuarioId)}.json`);
  return archivo.exists ? archivo.textSync() : null;
}

function escribirTexto(usuarioId: string, texto: string | null): void {
  if (enWeb) {
    if (texto === null) globalThis.localStorage?.removeItem(claveDe(usuarioId));
    else globalThis.localStorage?.setItem(claveDe(usuarioId), texto);
    return;
  }
  const archivo = new File(Paths.document, `${claveDe(usuarioId)}.json`);
  if (texto === null) {
    if (archivo.exists) archivo.delete();
    return;
  }
  if (!archivo.exists) archivo.create();
  archivo.writeSync(texto);
}

function leerGuardado(usuarioId: string): Guardado {
  try {
    const crudo = leerTexto(usuarioId);
    const datos = crudo ? (JSON.parse(crudo) as Partial<Guardado>) : null;
    if (datos?.version === 1 && datos.grupos && typeof datos.grupos === 'object') {
      return { version: 1, grupos: datos.grupos };
    }
  } catch {
    /* Sin acceso o con datos rotos: se empieza de cero. */
  }
  return { version: 1, grupos: {} };
}

/** Los borradores del docente, sin lo vencido ni lo que no sea una nota válida. */
export function leerBorradores(usuarioId: string): Record<string, Borrador> {
  const { grupos } = leerGuardado(usuarioId);
  const limite = Date.now() - VIDA_MS;
  const resultado: Record<string, Borrador> = {};
  for (const [clave, grupo] of Object.entries(grupos)) {
    if (!grupo || Date.parse(grupo.actualizado) < limite) continue;
    const notas: Borrador = {};
    for (const [alumnoId, fila] of Object.entries(grupo.notas ?? {})) {
      const limpia: Record<string, number> = {};
      for (const [criterioId, nota] of Object.entries(fila ?? {})) if (esNota(nota)) limpia[criterioId] = nota;
      if (Object.keys(limpia).length) notas[alumnoId] = limpia;
    }
    if (Object.keys(notas).length) resultado[clave] = notas;
  }
  return resultado;
}

/**
 * Guarda los borradores. Un grupo que no cambió conserva su fecha —si no,
 * nunca vencería—; uno vacío se borra; sin ninguno, se borra el archivo.
 */
export function escribirBorradores(usuarioId: string, borradores: Record<string, Borrador>): void {
  try {
    const anterior = leerGuardado(usuarioId).grupos;
    const ahora = new Date().toISOString();
    const grupos: Record<string, Grupo> = {};
    for (const [clave, notas] of Object.entries(borradores)) {
      if (!Object.values(notas).some((fila) => Object.keys(fila).length)) continue;
      const previo = anterior[clave];
      const igual = previo && JSON.stringify(previo.notas) === JSON.stringify(notas);
      grupos[clave] = { notas, actualizado: igual ? previo.actualizado : ahora };
    }
    escribirTexto(usuarioId, Object.keys(grupos).length ? JSON.stringify({ version: 1, grupos }) : null);
  } catch {
    /* Sin espacio o sin permiso: la tabla sigue andando sin recuperar. */
  }
}
