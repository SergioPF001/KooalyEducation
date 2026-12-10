import {
  bruto,
  leerError,
  pedir,
  type DesafioMfa,
  type RespuestaAccesoMovil,
  type UsuarioSesion,
} from './cliente';
import { conDesafio } from './desafio';
import { borrarTokens, guardarTokens, leerRefresco } from './tokens';

/** Lo que el actor puede hacer, ya resuelto por el servidor (`/auth/yo`). */
export interface Actor {
  usuarioId: string;
  roles: string[];
  permisos: string[];
  alumnoId: string | null;
  docenteId: string | null;
  apoderadoId: string | null;
}

/**
 * Correo y contraseña.
 *
 * Devuelve el desafío si la cuenta tiene la verificación en dos pasos
 * encendida (202): el servidor ya mandó el código de seis dígitos al correo.
 * No avisa a la app de la sesión nueva: primero hay que comprobar que la
 * cuenta tiene sitio en la app, y eso lo decide el proveedor de sesión.
 */
export async function iniciarSesion(
  email: string,
  contrasena: string,
): Promise<UsuarioSesion | DesafioMfa> {
  /* Con la prueba de trabajo anti-bots (`desafio.ts`). */
  const respuesta = await conDesafio('/auth/iniciar-sesion', { email, contrasena });

  const datos = (await respuesta.json()) as RespuestaAccesoMovil | DesafioMfa;
  if ('requiereMfa' in datos) return datos;
  await guardarTokens(datos);
  return datos.usuario;
}

/** El código OTP que llegó al correo tras una contraseña válida. */
export async function verificarMfa(
  desafioId: string,
  codigo: string,
): Promise<UsuarioSesion> {
  const respuesta = await bruto('/auth/verificar-mfa', {
    metodo: 'POST',
    cuerpo: { desafioId, codigo },
    publica: true,
  });
  if (!respuesta.ok) throw await leerError(respuesta);

  const datos = (await respuesta.json()) as RespuestaAccesoMovil;
  await guardarTokens(datos);
  return datos.usuario;
}

/**
 * Cierra la sesión en el servidor y borra los tokens del teléfono.
 *
 * Aunque el servidor no responda, el teléfono queda sin sesión: si alguien
 * pulsó «salir», lo último que debe pasar es que siga dentro.
 */
export async function cerrarSesion(): Promise<void> {
  try {
    const tokenRefresco = await leerRefresco();
    if (tokenRefresco) {
      await bruto('/auth/cerrar-sesion', {
        metodo: 'POST',
        cuerpo: { tokenRefresco },
        publica: true,
      });
    }
  } catch {
    /* Sin red: el token caducará solo en el servidor. */
  } finally {
    await borrarTokens();
  }
}

export function yo(senal?: AbortSignal): Promise<Actor> {
  return pedir<Actor>('/auth/yo', { senal });
}

/* ── Recuperar la contraseña (OTP por correo) ──────────────────────── */

/** Siempre responde 202, exista o no el correo: no revela quién tiene cuenta. */
export async function pedirCodigoRecuperacion(email: string): Promise<void> {
  await conDesafio('/auth/recuperar', { email });
}

export function verificarCodigoRecuperacion(
  email: string,
  codigo: string,
): Promise<{ autorizacion: string }> {
  return pedir('/auth/verificar-codigo-recuperacion', {
    metodo: 'POST',
    cuerpo: { email, codigo },
    publica: true,
  });
}

export async function restablecerContrasena(
  autorizacion: string,
  nueva: string,
): Promise<void> {
  await pedir<void>('/auth/restablecer-contrasena', {
    metodo: 'POST',
    cuerpo: { autorizacion, nueva },
    publica: true,
  });
}
