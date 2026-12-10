import type { ChatResumen } from '@contrato';

/* El adelanto de un chat en la lista, sin depender de la API: lo usan la
   lista y sus pruebas. La web tiene lo mismo en `@kooaly/api` (AdelantoChat). */

/**
 * El texto del último mensaje, como lo resume el servidor. Si fue solo un
 * adjunto, queda vacío: lo dice la píldora.
 */
export const adelanto = (c: ChatResumen) => {
  if (c.ultimoMensaje) return c.ultimoMensaje;
  if (c.ultimoAdjunto) return '';
  return c.ultimoMensaje ?? 'Todavía no hay mensajes';
};

/** Lo que va delante del adelanto: «Tú» si lo escribió quien mira; si no, su nombre de pila. */
export function autorDelUltimo(c: Pick<ChatResumen, 'ultimoAutorId' | 'participantes'>, miId: string | null | undefined): string | null {
  if (!c.ultimoAutorId) return null;
  if (c.ultimoAutorId === miId) return 'Tú';
  const autor = c.participantes.find((p) => p.usuarioId === c.ultimoAutorId);
  return autor?.nombre.trim().split(/\s+/)[0] || null;
}

/** «Imagen adjunta», «3 imágenes», «Archivo adjunto», «2 archivos». */
export function rotuloAdjunto(a: NonNullable<ChatResumen['ultimoAdjunto']>): string {
  if (a.tipo === 'imagen') return a.cantidad === 1 ? 'Imagen adjunta' : `${a.cantidad} imágenes`;
  return a.cantidad === 1 ? 'Archivo adjunto' : `${a.cantidad} archivos`;
}
