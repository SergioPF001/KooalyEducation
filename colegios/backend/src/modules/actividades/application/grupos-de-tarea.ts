import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';

export interface GrupoTarea {
  id: string;
  nombre: string;
  liderAlumnoId: string;
  alumnoIds: string[];
}

export function gruposDeTarea(consigna: unknown[]): GrupoTarea[] | null {
  for (const parte of consigna) {
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) continue;
    const configuracion = (parte as Record<string, unknown>).configuracion;
    if (!configuracion || typeof configuracion !== 'object' || Array.isArray(configuracion)) continue;
    const datos = configuracion as Record<string, unknown>;
    if (datos.grupal !== true) return null;
    /* Una tarea antigua podía guardar la marca grupal sin equipos. Se sigue
       leyendo como individual hasta que el docente la edite y los configure. */
    if (!Array.isArray(datos.grupos)) return null;
    return datos.grupos.map((valor) => {
      if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw new ReglaViolada('Hay un grupo inválido');
      const grupo = valor as Record<string, unknown>;
      if (typeof grupo.id !== 'string' || !grupo.id.trim() || typeof grupo.nombre !== 'string' || !grupo.nombre.trim() ||
          typeof grupo.liderAlumnoId !== 'string' || !Array.isArray(grupo.alumnoIds) ||
          !grupo.alumnoIds.every((id) => typeof id === 'string')) {
        throw new ReglaViolada('Cada grupo necesita nombre, integrantes y líder');
      }
      return {
        id: grupo.id.trim(),
        nombre: grupo.nombre.trim(),
        liderAlumnoId: grupo.liderAlumnoId,
        alumnoIds: grupo.alumnoIds,
      };
    });
  }
  return null;
}

export function validarGrupos(grupos: GrupoTarea[] | null, alumnos: string[]): void {
  if (!grupos) return;
  if (grupos.length === 0) throw new ReglaViolada('Crea al menos un grupo para la tarea');
  const vistos = new Set<string>();
  const claves = new Set<string>();
  const matriculados = new Set(alumnos);
  for (const grupo of grupos) {
    if (claves.has(grupo.id)) throw new ReglaViolada('Los grupos deben tener identificadores distintos');
    claves.add(grupo.id);
    if (grupo.alumnoIds.length === 0 || !grupo.alumnoIds.includes(grupo.liderAlumnoId)) {
      throw new ReglaViolada(`Elige un líder entre los integrantes de «${grupo.nombre}»`);
    }
    for (const id of grupo.alumnoIds) {
      if (!matriculados.has(id)) throw new ReglaViolada('Un integrante ya no pertenece al curso');
      if (vistos.has(id)) throw new ReglaViolada('Cada alumno debe estar en un solo grupo');
      vistos.add(id);
    }
  }
  if (vistos.size !== matriculados.size) throw new ReglaViolada('Asigna a todos los alumnos del curso a un grupo');
}

export function grupoDeAlumno(grupos: GrupoTarea[] | null, alumnoId: string): GrupoTarea | null {
  return grupos?.find((grupo) => grupo.alumnoIds.includes(alumnoId)) ?? null;
}
