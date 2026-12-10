import {
  MODULOS_CON_ALCANCE,
  PREFIJO_ROL_MODULO,
  rolDeModulo,
  type ModuloAdmin,
} from './modulos';

/**
 * El actor de la petición, ya resuelto.
 *
 * Lleva los permisos y también los *perfiles*: el alcance —qué pupilos, qué
 * secciones— se resuelve contra estos identificadores, no contra el usuario.
 * Un mismo usuario puede ser docente y apoderado, y cada papel abre puertas
 * distintas.
 */
export interface Actor {
  readonly usuarioId: string;
  readonly institucionId: string;
  readonly roles: readonly string[];
  /** Permisos en forma `recurso:accion`, ya expandidos desde los roles. */
  readonly permisos: ReadonlySet<string>;

  /** Perfil de alumno, si lo tiene. */
  readonly alumnoId: string | null;
  /** Perfil de docente, si lo tiene. */
  readonly docenteId: string | null;
  /** Perfil de apoderado, si lo tiene. */
  readonly apoderadoId: string | null;

  /**
   * La cuenta de dirección: rol admin y atributo privilegiado explícito.
   * Es la única que reparte accesos administrativos; el resto de los admin
   * administran el colegio, pero no deciden quién más lo hace.
   */
  readonly superAdmin: boolean;

  /**
   * La sesión desde la que llega la petición: la familia de refrescos que
   * nació al iniciar sesión. Con ella el perfil marca «esta sesión» y cierra
   * las demás. Falta en los actores que no salen de un token.
   */
  readonly familiaSesionId?: string;
}

export const ROL = {
  Alumno: 'alumno',
  Docente: 'docente',
  Apoderado: 'apoderado',
  Admin: 'admin',
  Tesoreria: 'tesoreria',
} as const;

export function tienePermiso(actor: Actor, permiso: string): boolean {
  return actor.permisos.has(permiso);
}

export function tieneRol(actor: Actor, rol: string): boolean {
  return actor.roles.includes(rol);
}

/**
 * El administrador tiene alcance institucional, así que se salta la
 * comprobación de pertenencia —pero no la de permiso: tesorería no implica
 * acceso a notas ni al revés.
 */
export function esAdmin(actor: Actor): boolean {
  return tieneRol(actor, ROL.Admin);
}

/**
 * ¿Administra alguno de estos módulos?
 *
 * Es `esAdmin` para quien recibió solo una parte del panel: donde el admin se
 * salta la comprobación de pertenencia —el docente que no dicta esa clase
 * igual puede corregir sus notas desde el panel—, quien administra Aulas
 * también, pero solo en lo que toca a Aulas.
 */
export function administra(actor: Actor, ...modulos: ModuloAdmin[]): boolean {
  return esAdmin(actor) || modulos.some((m) => tieneRol(actor, rolDeModulo(m)));
}

/** ¿Tiene algún acceso al panel, completo o por módulos? */
export function tieneAccesoAdministrativo(actor: Actor): boolean {
  return (
    esAdmin(actor) || actor.roles.some((r) => r.startsWith(PREFIJO_ROL_MODULO))
  );
}

/** ¿Alcance del colegio entero, por ser admin o por un módulo que lo pide? */
export function alcanceInstitucional(actor: Actor): boolean {
  return administra(actor, ...MODULOS_CON_ALCANCE);
}
