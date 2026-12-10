import type { Alumno } from "../../data/alumnos";

/**
 * Alumnos que entran en una tabla: se filtran por lo buscado y se ordenan por
 * nombre, igual en Notas que en Asistencia.
 *
 * Vive fuera de `tabla.tsx` para no mezclar componentes y funciones sueltas en
 * el mismo módulo, que es lo que deja sin refresco en caliente al fichero.
 */
export function alumnosVisibles(alumnos: Alumno[], busqueda: string): Alumno[] {
  const q = busqueda.trim().toLowerCase();
  const filtrados = alumnos.filter(
    (a) => q === "" || `${a.nombre} ${a.codigo}`.toLowerCase().includes(q),
  );
  return [...filtrados].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
