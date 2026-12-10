import type { Tema } from '@/tema/tema';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { useSalaAsignacion } from '@/tiempo-real/ProveedorTiempoReal';

/**
 * Formas y cuentas de la matriz de notas, las de
 * `apps/portal-profesores/src/data/calificaciones.ts`: la escala del colegio,
 * los promedios y el logro. La nómina y las notas salen del backend.
 */

/** Escala vigesimal: es la del colegio y no cambia por curso. */
export const NOTA_MAXIMA = 20;
export const NOTA_APROBATORIA = 11;

export interface Criterio {
  id: string;
  label: string;
}

export interface Competencia {
  id: string;
  label: string;
  criterios: Criterio[];
}

export interface Estudiante {
  id: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  foto?: string;
}

export const nombreCompleto = (e: Estudiante) => `${e.nombres} ${e.apellidos}`;

/**
 * Promedio de lo que tiene nota, a un decimal. Lo sin registrar no entra:
 * contarlo como cero hundiría a quien todavía no se le corrigió nada.
 */
export function promedio(valores: (number | null)[]): number | null {
  const puestas = valores.filter((v): v is number => v !== null);
  if (!puestas.length) return null;
  return Math.round((puestas.reduce((s, v) => s + v, 0) / puestas.length) * 10) / 10;
}

export const promedioCompetencia = (notas: Record<string, number | null>, competencia: Competencia) =>
  promedio(competencia.criterios.map((c) => notas[c.id] ?? null));

export const promedioCurso = (notas: Record<string, number | null>, competencias: Competencia[]) =>
  promedio(competencias.flatMap((k) => k.criterios.map((c) => notas[c.id] ?? null)));

export const etiquetaNota = (nota: number | null) => (nota === null ? '—' : String(nota));

/** Los cortes del backend (`notas_periodo.logro`): AD 18–20, A 11–17, B 8–10, C 0–7. */
export function logroDe(nota: number): string {
  if (nota >= 18) return 'AD';
  if (nota >= NOTA_APROBATORIA) return 'A';
  if (nota >= 8) return 'B';
  return 'C';
}

/** El color de la insignia de logro, como en el portal de alumnos. */
export function tonoLogro(c: Tema['c'], sigla: string): { fondo: string; texto: string } {
  switch (sigla) {
    case 'AD':
      return { fondo: c.tertiaryContainer, texto: c.onTertiaryContainer };
    case 'A':
      return { fondo: c.primaryContainer, texto: c.onPrimaryContainer };
    case 'B':
      return { fondo: c.warningContainer, texto: c.onWarningContainer };
    default:
      return { fondo: c.errorContainer, texto: c.onErrorContainer };
  }
}

/** En rojo lo que queda por debajo del aprobatorio. */
export const colorNota = (c: Tema['c'], nota: number | null) =>
  nota === null ? c.onSurfaceVariant : nota < NOTA_APROBATORIA ? c.error : c.onSurface;

const SIN_TAREAS = { incluidas: false, actividades: [] as { id: string; titulo: string }[] };

/**
 * La matriz de una de sus secciones en un periodo. Calificar una entrega
 * desde la revisión la actualiza sola, igual que en la web.
 */
export function useMatrizDeSeccion(asignacionId: string | undefined, periodoId: string | undefined) {
  const consulta = useConsulta(
    (senal) =>
      asignacionId && periodoId ? api.matrizNotas(asignacionId, periodoId, senal) : Promise.resolve(null),
    [asignacionId, periodoId],
    { temas: ['calificacion', 'entregas'] },
  );

  /* `consolidado_recalculado` es lo único que se emite cuando administración
     borra una nota manual: sin él, la celda quedaría con la nota vieja. */
  useSalaAsignacion(asignacionId, (cambio) => {
    if (cambio.tipo === 'calificacion.entrega_calificada' || cambio.tipo === 'calificacion.consolidado_recalculado') {
      consulta.recargar();
    }
  });

  const m = consulta.datos;
  return {
    ...consulta,
    competencias: m?.competencias ?? [],
    alumnos: m?.alumnos ?? [],
    tareas: m?.tareas ?? SIN_TAREAS,
  };
}
