import { sha256Hex } from "./sha256";

/**
 * La prueba de trabajo que piden el acceso y la recuperación de contraseña
 * (`DesafioHumanoService` en el backend).
 *
 * El formulario la empieza a resolver al abrirse (`prepararDesafio`), mientras
 * la persona escribe, y al enviar se toma ya lista (`tomarDesafio`): en la
 * práctica no se nota. Cada solución sirve una vez; si el servidor la rechaza
 * por vencida, quien envía pide otra y reintenta una sola vez.
 */

export interface Desafio {
  algoritmo: "SHA-256";
  desafio: string;
  maximo: number;
  sal: string;
  firma: string;
}

type Respuesta = Desafio | { activo: false };

/** Busca el número; devuelve la solución en base64, lista para el cuerpo. */
export function resolverDesafio(d: Desafio): string {
  for (let numero = 0; numero <= d.maximo; numero++) {
    if (sha256Hex(d.sal + numero) === d.desafio) {
      return btoa(JSON.stringify({ desafio: d.desafio, numero, sal: d.sal, firma: d.firma }));
    }
  }
  throw new Error("No se pudo resolver la verificación de seguridad");
}

const vencimiento = (d: Desafio) => Number(/[?&]expira=(\d+)/.exec(d.sal)?.[1] ?? 0) * 1000;

/** Margen para que no venza entre que se resuelve y llega al servidor. */
const MARGEN_MS = 30_000;

let preparado: { solucion: Promise<string | undefined>; vence: Promise<number> } | null = null;

function preparar(pedir: () => Promise<Respuesta>) {
  const desafio = pedir();
  /* Cede el hilo antes de calcular: el formulario termina de pintarse. */
  const solucion = desafio.then(
    (d) =>
      new Promise<string | undefined>((resolver, rechazar) => {
        setTimeout(() => {
          try {
            resolver("activo" in d ? undefined : resolverDesafio(d));
          } catch (error) {
            rechazar(error);
          }
        }, 0);
      }),
  );
  const vence = desafio.then((d) => ("activo" in d ? Infinity : vencimiento(d)));
  /* Si falla en segundo plano, ya se volverá a pedir al enviar. */
  solucion.catch(() => undefined);
  vence.catch(() => undefined);
  return { solucion, vence };
}

/** Empieza a resolver en segundo plano; se llama al abrir el formulario. */
export function prepararDesafio(pedir: () => Promise<Respuesta>): void {
  preparado ??= preparar(pedir);
}

/**
 * La solución para enviar ahora: la preparada si sigue vigente, o una nueva.
 * `undefined` si el servidor tiene la protección apagada.
 */
export async function tomarDesafio(pedir: () => Promise<Respuesta>): Promise<string | undefined> {
  const listo = preparado;
  preparado = null;
  if (listo) {
    try {
      if ((await listo.vence) - MARGEN_MS > Date.now()) return await listo.solucion;
    } catch {
      /* La preparada falló: se pide otra abajo. */
    }
  }
  return preparar(pedir).solucion;
}

/** Si el rechazo fue por la verificación anti-bots (vencida, ya usada). */
export function esRechazoDeDesafio(error: unknown): boolean {
  const detalles = (error as { detalles?: Record<string, unknown> } | null)?.detalles;
  return detalles?.campo === "desafio";
}
