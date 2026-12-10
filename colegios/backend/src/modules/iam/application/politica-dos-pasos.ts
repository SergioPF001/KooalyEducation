/**
 * Qué decide sobre el segundo factor de una cuenta: ella misma, nadie, o la
 * regla del colegio.
 *
 *  · `exenta`: la cuenta principal de administración no lo pide nunca.
 *  · `obligatoria`: el personal con acceso a gestión o tesorería lo pide en
 *    cada inicio de sesión, aunque la IP sea conocida, y no lo puede apagar.
 *  · `opcional`: alumnos, docentes y apoderados. Encendida —que es como
 *    empieza toda cuenta—, se pide el código solo desde una IP que la cuenta
 *    todavía no verificó; las verificadas se recuerdan 30 días. Una IP
 *    compartida, como la del colegio, no prueba quién está detrás: es un
 *    alivio de fricción aceptado a cambio de ese riesgo.
 */
export type PoliticaDosPasos = 'exenta' | 'obligatoria' | 'opcional';

/** Los roles de aula: con solo estos, la cuenta decide su segundo factor. */
const ROLES_DE_AULA: readonly string[] = ['alumno', 'docente', 'apoderado'];

export function politicaDosPasos(
  email: string,
  roles: readonly string[],
): PoliticaDosPasos {
  if (esAdministracionPrincipal(email, roles)) return 'exenta';
  return roles.every((rol) => ROLES_DE_AULA.includes(rol))
    ? 'opcional'
    : 'obligatoria';
}

/**
 * La cuenta principal de administración: la de correo `admin@…` con el rol
 * `admin`. Se pide el correo exacto y no que «empiece por admin» para que
 * crear otra cuenta como `admin.pagos@…` no la deje sin segundo factor.
 */
export function esAdministracionPrincipal(
  email: string,
  roles: readonly string[],
): boolean {
  const local = email.trim().toLowerCase().split('@')[0];
  return local === 'admin' && roles.includes('admin');
}

/** ¿Se le pide código a esta cuenta en algún caso? */
export function usaDosPasos(
  politica: PoliticaDosPasos,
  preferencia: boolean,
): boolean {
  return politica === 'obligatoria' || (politica === 'opcional' && preferencia);
}
