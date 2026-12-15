import { UnauthorizedException } from '@nestjs/common';

/**
 * Ingreso con Google desde un botón propio (con el estilo de la landing).
 *
 * El navegador abre la ventana de Google con `initTokenClient` y recibe un
 * token de acceso de corta vida. Aquí se le pregunta a Google por ese token:
 * tiene que haber sido emitido para NUESTRO ID de cliente —si no, cualquier
 * otra aplicación podría reenviarnos los tokens de sus usuarios—, seguir
 * vigente y traer un correo verificado. Solo entonces se confía en el correo.
 */
const INFO_TOKEN = 'https://oauth2.googleapis.com/tokeninfo';
const PERFIL = 'https://openidconnect.googleapis.com/v1/userinfo';

export interface IdentidadGoogle {
  sub: string;
  email: string;
  nombre: string | null;
}

type Pedir = (url: string, opciones?: RequestInit) => Promise<Response>;

const rechazar = (): never => {
  throw new UnauthorizedException('No pudimos validar tu cuenta de Google. Inténtalo de nuevo.');
};

export async function verificarAccesoGoogle(
  token: string,
  clienteId: string,
  pedir: Pedir = (url, opciones) => fetch(url, { ...opciones, signal: AbortSignal.timeout(10_000) }),
): Promise<IdentidadGoogle> {
  if (!/^[\w.\-~+/]{20,4096}$/.test(token)) rechazar();

  const respuesta = await pedir(`${INFO_TOKEN}?access_token=${encodeURIComponent(token)}`).catch(rechazar);
  if (!respuesta.ok) rechazar();
  const info = (await respuesta.json().catch(rechazar)) as Record<string, unknown>;

  if (info.aud !== clienteId) rechazar();
  if (info.azp !== undefined && info.azp !== clienteId) rechazar();
  if (!(Number(info.expires_in) > 0)) rechazar();
  const { sub, email, email_verified } = info;
  if (typeof sub !== 'string' || !sub || sub.length > 255) rechazar();
  if (typeof email !== 'string' || !email.includes('@')) rechazar();
  // Un correo no verificado por Google no prueba que la cuenta sea de esa persona.
  if (email_verified !== true && email_verified !== 'true') rechazar();

  // El nombre es un extra: si Google no lo da, se usa el del correo.
  let nombre: string | null = null;
  try {
    const perfil = await pedir(PERFIL, { headers: { Authorization: `Bearer ${token}` } });
    if (perfil.ok) {
      const datos = (await perfil.json()) as { sub?: unknown; name?: unknown };
      if (datos.sub === sub && typeof datos.name === 'string' && datos.name.trim()) {
        nombre = datos.name.trim().slice(0, 120);
      }
    }
  } catch {
    /* sin nombre */
  }

  return { sub: sub as string, email: (email as string).trim().toLowerCase(), nombre };
}
