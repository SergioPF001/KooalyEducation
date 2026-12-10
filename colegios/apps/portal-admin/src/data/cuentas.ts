/**
 * Vocabulario de la sección de cuentas.
 *
 * Las cuentas las sirve el backend —`useCuentasPanel` y `useDetalleCuenta`—;
 * acá queda solo cómo se rotulan en pantalla. Antes este archivo generaba las
 * nóminas de los tres roles con un hash del nombre del rol: ciento cuarenta y
 * ocho personas inventadas, con su correo, su aula y su teléfono, que se veían
 * como si fueran las del colegio.
 *
 * Los tres listados de valores que quedan no son un catálogo escrito a mano:
 * son los que admite la base —el tipo de documento, la condición del docente y
 * el parentesco del vínculo—, y si aquí dijeran otra cosa el servidor
 * rechazaría el alta.
 */

/** Los tres roles que administra la pantalla de cuentas. */
export type RolCuenta = 'alumnos' | 'docentes' | 'padres'

/**
 * Lo que puede enseñar la pantalla: un rol, o los accesos al panel. Esa
 * última vista es solo de la cuenta de dirección.
 */
export type VistaCuentas = RolCuenta | 'administracion'

/** Una cuenta tal como la pintan la tarjeta y la fila de la tabla. */
export type Cuenta = import('../datos').CuentaPanel

/**
 * Rótulo de la píldora y de la columna que cambia con el rol.
 *
 * `columna` es lo que cada rol necesita ver de un vistazo: el aula del alumno,
 * la especialidad del docente, de quién responde el apoderado.
 */
export const ROLES: { key: RolCuenta; label: string; columna: string; singular: string }[] = [
  { key: 'alumnos', label: 'Alumnos', columna: 'Aula', singular: 'alumno' },
  { key: 'docentes', label: 'Docentes', columna: 'Especialidad', singular: 'docente' },
  { key: 'padres', label: 'Padres', columna: 'Representa a', singular: 'padre' },
]

/** El papel que le toca en el backend a cada rol de la pantalla. */
export const PAPEL_DE_ROL = {
  alumnos: 'alumno',
  docentes: 'docente',
  padres: 'apoderado',
} as const

/** Documentos con los que el colegio identifica a una persona. */
export const DOCUMENTOS = ['DNI', 'CE', 'PASAPORTE'] as const

/** Cómo está contratado un docente. */
export const CONDICIONES = [
  { valor: 'nombrado', etiqueta: 'Nombrado' },
  { valor: 'contratado', etiqueta: 'Contratado' },
] as const

/** Qué es el apoderado del alumno; va en el vínculo, no en la cuenta. */
export const PARENTESCOS = [
  { valor: 'madre', etiqueta: 'Madre' },
  { valor: 'padre', etiqueta: 'Padre' },
  { valor: 'tutor', etiqueta: 'Tutor' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const
