import { bruto, leerError, type Opciones } from './cliente';
import { sha256Hex } from './sha256';

/**
 * La prueba de trabajo del acceso y la recuperación, hermana de
 * `packages/api/src/desafio.ts` (`DesafioHumanoService` en el backend).
 *
 * La pantalla la empieza a resolver al abrirse (`prepararDesafio`), mientras
 * la persona escribe; al enviar se toma ya lista. Cada solución sirve una vez:
 * si el servidor la rechaza por vencida, se pide otra y se reintenta una sola
 * vez (`conDesafio`).
 */

interface Desafio {
  algoritmo: 'SHA-256';
  desafio: string;
  maximo: number;
  sal: string;
  firma: string;
}

type Respuesta = Desafio | { activo: false };

async function pedirDesafio(): Promise<Respuesta> {
  const respuesta = await bruto('/auth/desafio', { publica: true });
  if (!respuesta.ok) throw await leerError(respuesta);
  return (await respuesta.json()) as Respuesta;
}

export function resolverDesafio(d: Desafio): string {
  for (let numero = 0; numero <= d.maximo; numero++) {
    if (sha256Hex(d.sal + numero) === d.desafio) {
      return btoa(JSON.stringify({ desafio: d.desafio, numero, sal: d.sal, firma: d.firma }));
    }
  }
  throw new Error('No se pudo resolver la verificación de seguridad');
}

const vencimiento = (d: Desafio) => Number(/[?&]expira=(\d+)/.exec(d.sal)?.[1] ?? 0) * 1000;
const MARGEN_MS = 30_000;

let preparado: { solucion: Promise<string | undefined>; vence: Promise<number> } | null = null;

function preparar() {
  const desafio = pedirDesafio();
  /* Cede el hilo antes de calcular: la pantalla termina de pintarse. */
  const solucion = desafio.then(
    (d) =>
      new Promise<string | undefined>((resolver, rechazar) => {
        setTimeout(() => {
          try {
            resolver('activo' in d ? undefined : resolverDesafio(d));
          } catch (error) {
            rechazar(error);
          }
        }, 0);
      }),
  );
  const vence = desafio.then((d) => ('activo' in d ? Infinity : vencimiento(d)));
  solucion.catch(() => undefined);
  vence.catch(() => undefined);
  return { solucion, vence };
}

/** Empieza a resolver en segundo plano; se llama al abrir la pantalla. */
export function prepararDesafio(): void {
  preparado ??= preparar();
}

async function tomarDesafio(): Promise<string | undefined> {
  const listo = preparado;
  preparado = null;
  if (listo) {
    try {
      if ((await listo.vence) - MARGEN_MS > Date.now()) return await listo.solucion;
    } catch {
      /* Falló en segundo plano: se pide otra abajo. */
    }
  }
  return preparar().solucion;
}

/**
 * Una escritura pública protegida por el desafío. Si el servidor lo rechaza
 * (`detalles.campo === 'desafio'`), se reintenta una vez con uno nuevo.
 */
export async function conDesafio(
  ruta: string,
  cuerpo: Record<string, unknown>,
  opciones: Omit<Opciones, 'metodo' | 'cuerpo'> = {},
): Promise<Response> {
  const enviar = async () =>
    bruto(ruta, {
      ...opciones,
      metodo: 'POST',
      cuerpo: { ...cuerpo, desafio: await tomarDesafio() },
      publica: true,
    });
  const primera = await enviar();
  if (primera.ok) return primera;
  const error = await leerError(primera);
  if (error.detalles?.campo !== 'desafio') throw error;
  const segunda = await enviar();
  if (!segunda.ok) throw await leerError(segunda);
  return segunda;
}
