import {
  DatosInvalidos,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';

/* ────────────────────────────────────────────────────────────
   Reglas del Google Workspace de un colegio, sin Google ni base
   de datos: qué permisos se piden, qué es un dominio válido y qué
   quiso decir Google cuando algo falló.
   ──────────────────────────────────────────────────────────── */

/**
 * Lo que el administrador del colegio autoriza para la cuenta de servicio de
 * Kooaly. Crear y borrar los eventos de la clase en el calendario del docente
 * y ver quién está en su reunión. Nada de correo, Drive ni el resto del
 * calendario.
 */
export const ALCANCES_WORKSPACE = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.readonly',
] as const;

/** Correos gratuitos: no son de un Workspace y no admiten delegación. */
const DOMINIOS_PUBLICOS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'hotmail.es',
  'outlook.com',
  'outlook.es',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.es',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
]);

const DOMINIO =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/**
 * El dominio tal como se guarda: en minúsculas y sin adornos. Acepta que se
 * pegue un correo (`ana@colegio.edu.pe`), con `@` delante o una URL.
 */
export function normalizarDominio(entrada: string): string {
  let dominio = entrada.trim().toLowerCase();
  dominio = dominio.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (dominio.includes('@'))
    dominio = dominio.slice(dominio.lastIndexOf('@') + 1);
  if (!DOMINIO.test(dominio)) {
    throw new DatosInvalidos(
      'Escribe el dominio del correo institucional, por ejemplo colegio.edu.pe',
    );
  }
  if (DOMINIOS_PUBLICOS.has(dominio)) {
    throw new ReglaViolada(
      `${dominio} es un correo gratuito, no un Google Workspace. Escribe el dominio del correo institucional del colegio.`,
    );
  }
  return dominio;
}

/** Si el correo es de ese dominio exacto: un subdominio no cuenta. */
export function esDelDominio(correo: string, dominio: string): boolean {
  return correo.trim().toLowerCase().endsWith(`@${dominio}`);
}

export type MotivoFalloGoogle =
  | 'sin-autorizacion'
  | 'usuario-no-existe'
  | 'servicio-desactivado'
  | 'api-deshabilitada'
  | 'sin-meet'
  | 'desconocido';

/** Marca del evento que se creó sin enlace de Meet. */
export const SIN_MEET = 'SIN_MEET';

/**
 * Qué quiso decir Google, en palabras para el administrador del colegio.
 *
 * Los errores de la delegación llegan al pedir el token —`unauthorized_client`
 * si el colegio no autorizó el ID de cliente o los permisos, `invalid_grant`
 * si el correo no existe en su dominio— y los de Calendar, al crear el evento.
 */
export function clasificarErrorGoogle(causa: unknown): {
  motivo: MotivoFalloGoogle;
  mensaje: string;
} {
  const texto = textoDe(causa).toLowerCase();

  if (texto.includes(SIN_MEET.toLowerCase())) {
    return {
      motivo: 'sin-meet',
      mensaje:
        'Google creó el evento pero no generó el enlace de Meet. Revisa que Google Meet esté activado para los docentes en la consola del colegio.',
    };
  }
  if (
    texto.includes('unauthorized_client') ||
    texto.includes('not authorized for any of the scopes') ||
    texto.includes('client is unauthorized')
  ) {
    return {
      motivo: 'sin-autorizacion',
      mensaje:
        'Google todavía no reconoce la autorización de Kooaly. Revisa en tu consola de Google que el ID de cliente y los dos permisos estén pegados tal cual. Si lo acabas de hacer, espera unos minutos y vuelve a probar.',
    };
  }
  if (
    texto.includes('invalid_grant') &&
    (texto.includes('invalid email') || texto.includes('user id'))
  ) {
    return {
      motivo: 'usuario-no-existe',
      mensaje:
        'Ese correo no existe en el Google Workspace del colegio o la cuenta está suspendida.',
    };
  }
  if (
    texto.includes('accessnotconfigured') ||
    texto.includes('service_disabled') ||
    texto.includes('has not been used in project')
  ) {
    return {
      motivo: 'api-deshabilitada',
      mensaje:
        'Falta habilitar la API de Google Calendar o de Meet en el proyecto de Kooaly. Escríbenos a soporte.',
    };
  }
  if (
    texto.includes('notacalendaruser') ||
    texto.includes('calendar usage limits') ||
    (texto.includes('403') && texto.includes('forbidden'))
  ) {
    return {
      motivo: 'servicio-desactivado',
      mensaje:
        'Esa cuenta no tiene Google Calendar activado. Actívalo para los docentes en la consola de Google del colegio.',
    };
  }
  return {
    motivo: 'desconocido',
    mensaje: `Google respondió con un error inesperado: ${textoDe(causa).slice(0, 200)}`,
  };
}

/** El detalle de un error de `googleapis`: trae la respuesta de Google. */
export function textoDe(causa: unknown): string {
  const respuesta = (
    causa as { response?: { status?: number; data?: unknown } }
  )?.response;
  if (respuesta) {
    return `HTTP ${respuesta.status} ${JSON.stringify(respuesta.data)}`;
  }
  return causa instanceof Error ? causa.message : String(causa);
}
