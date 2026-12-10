/**
 * El tipo de un alumno en las tablas del panel.
 *
 * Antes este módulo generaba nóminas a partir del id del aula, con nombres y
 * correos inventados de forma determinista. Ya no hace falta: la nómina la
 * sirve el backend y la construye `AlumnoAdmin` en `datos/`. Se conserva el
 * reexporte para no cambiar los veinte archivos que importan `Alumno` de aquí.
 */
export type { AlumnoAdmin as Alumno } from '../datos'
