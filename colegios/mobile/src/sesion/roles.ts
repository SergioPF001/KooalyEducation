/**
 * Qué parte de la app le toca a una cuenta.
 *
 * La app tiene tres portales —alumnos, profesores y padres— y ninguno más: no
 * existe una pantalla de administración a la que redirigir, ni siquiera
 * oculta. Una cuenta que solo es administrativa no entra; una que es docente y
 * además tiene módulos del panel (el subdirector que dicta) entra como docente
 * y nunca ve nada del panel.
 *
 * Lo que de verdad protege los datos es el backend, que comprueba roles y
 * permisos en cada petición. Esto decide qué se pinta.
 */
export type PortalMovil = 'alumno' | 'docente' | 'apoderado';

/** La misma precedencia que la web, sin administración: la cuenta de trabajo gana. */
const PRECEDENCIA: readonly PortalMovil[] = ['docente', 'apoderado', 'alumno'];

export function portalMovilDe(roles: readonly string[]): PortalMovil | null {
  return PRECEDENCIA.find((rol) => roles.includes(rol)) ?? null;
}

export const MENSAJE_SIN_APP =
  'Esta app es para alumnos, docentes y familias. Ingresa a tu portal desde la web.';
