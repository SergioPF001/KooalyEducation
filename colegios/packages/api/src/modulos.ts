/**
 * Los módulos del panel de administración, tal como los reparte la dirección.
 *
 * Es el espejo de `backend/src/shared/autorizacion/modulos.ts`: allá cada
 * módulo es un rol `admin_<clave>` con sus permisos, y acá, lo que la
 * interfaz necesita para enseñarlo —rótulo, ruta dentro del panel y grupo del
 * menú—. El servidor manda: si una cuenta abre un módulo que no tiene, el
 * guarda de permisos la para ahí. Este archivo solo decide qué se dibuja.
 */

export type ModuloAdmin =
  | 'aulas'
  | 'cursos'
  | 'cuentas'
  | 'notas'
  | 'asistencia'
  | 'pagos'
  | 'reportes'
  | 'anuncios'
  | 'mensajeria'
  | 'resenas'

export interface DefinicionModulo {
  clave: ModuloAdmin
  nombre: string
  /** Ruta dentro del portal de administración. */
  ruta: string
  /** Grupo del menú lateral del panel. */
  grupo: string
  descripcion: string
}

/** En el orden del menú del panel. */
export const MODULOS_ADMIN: readonly DefinicionModulo[] = [
  {
    clave: 'aulas',
    nombre: 'Aulas',
    ruta: '/aulas',
    grupo: 'Gestión',
    descripcion: 'Aulas, horario, matrícula, material y notas del aula',
  },
  {
    clave: 'cursos',
    nombre: 'Cursos',
    ruta: '/cursos',
    grupo: 'Gestión',
    descripcion: 'Catálogo de cursos, competencias, docentes y material',
  },
  {
    clave: 'cuentas',
    nombre: 'Cuentas',
    ruta: '/cuentas',
    grupo: 'Control Académico',
    descripcion: 'Alta y edición de cuentas, vínculos y matrícula',
  },
  {
    clave: 'notas',
    nombre: 'Notas y Libretas',
    ruta: '/notas',
    grupo: 'Control Académico',
    descripcion: 'Registro de notas, libretas y cierre de periodos',
  },
  {
    clave: 'asistencia',
    nombre: 'Asistencia',
    ruta: '/asistencia',
    grupo: 'Control Académico',
    descripcion: 'Consulta y corrección de la asistencia',
  },
  {
    clave: 'resenas',
    nombre: 'Reseñas',
    ruta: '/resenas',
    grupo: 'Control Académico',
    descripcion: 'Reseñas de los alumnos a sus docentes y la encuesta de fin de año',
  },
  {
    clave: 'pagos',
    nombre: 'Pagos',
    ruta: '/pagos',
    grupo: 'Tesorería',
    descripcion: 'Cobros, cargos, becas y conceptos de pago',
  },
  {
    clave: 'reportes',
    nombre: 'Reportes',
    ruta: '/reportes',
    grupo: 'Tesorería',
    descripcion: 'Reportes de pagos y estado de cuenta por alumno',
  },
  {
    clave: 'anuncios',
    nombre: 'Anuncios',
    ruta: '/anuncios',
    grupo: 'Comunicación',
    descripcion: 'Avisos publicados para las aulas',
  },
  {
    clave: 'mensajeria',
    nombre: 'Mensajería',
    ruta: '/mensajeria',
    grupo: 'Comunicación',
    descripcion: 'Mensajes y supervisión de conversaciones',
  },
]

const PREFIJO = 'admin_'

/** ¿Administra el colegio entero, por su rol y no por delegación? */
export function esAdminCompleto(roles: readonly string[]): boolean {
  return roles.includes('admin')
}

/** Los módulos que puede abrir: todos con el rol completo, si no los suyos. */
export function modulosDe(roles: readonly string[]): ModuloAdmin[] {
  if (esAdminCompleto(roles)) return MODULOS_ADMIN.map(m => m.clave)
  return MODULOS_ADMIN.filter(m => roles.includes(`${PREFIJO}${m.clave}`)).map(m => m.clave)
}

/** ¿Tiene algún acceso al panel, completo o por módulos? */
export function tieneAccesoAdministrativo(roles: readonly string[]): boolean {
  return esAdminCompleto(roles) || roles.some(r => r.startsWith(PREFIJO))
}

/**
 * La cuenta de dirección: el servidor devuelve su atributo privilegiado.
 * Es la única que reparte los accesos; el servidor lo comprueba igual.
 */
export function esSuperAdmin(usuario: { superAdmin: boolean; roles: readonly string[] } | null): boolean {
  return (
    usuario !== null &&
    esAdminCompleto(usuario.roles) &&
    usuario.superAdmin === true
  )
}

/** El módulo al que pertenece una ruta del panel, si es de alguno. */
export function moduloDeRuta(ruta: string): ModuloAdmin | null {
  return MODULOS_ADMIN.find(m => ruta === m.ruta || ruta.startsWith(`${m.ruta}/`))?.clave ?? null
}
