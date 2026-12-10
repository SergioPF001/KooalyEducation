/**
 * Formas y cuentas de la matriz de notas.
 *
 * Las competencias, las secciones, la nómina y las notas salen del backend
 * (`useMatrizDeSeccion`). Acá quedan la escala del colegio, las formas que
 * pinta la tabla y los promedios, que son aritmética y no dependen de dónde
 * vengan los números.
 */

/** Escala vigesimal: es la del colegio y no cambia por curso. */
export const NOTA_MAXIMA = 20;

export const NOTA_APROBATORIA = 11;

export type Criterio = { id: string; label: string };
export type Competencia = { id: string; label: string; criterios: Criterio[] };

/** Una sección donde se dicta el curso. */
export type Seccion = { id: string; label: string; aula: string };

export type Estudiante = {
  id: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  /** Foto de perfil; si falta, la tabla cae en las iniciales. */
  foto?: string;
};

/** Nota por criterio, indexada por estudiante: `notas[alumnoId][criterioId]`. */
export type Notas = Record<string, Record<string, number | null>>;

/** Nombre tal como va en la tabla: nombres y los dos apellidos. */
export const nombreCompleto = (e: Estudiante) => `${e.nombres} ${e.apellidos}`;

/** Iniciales para el retrato cuando no hay foto. */
export const iniciales = (e: Estudiante) =>
  `${e.nombres[0] ?? ""}${e.apellidos[0] ?? ""}`.toUpperCase();

/* ── Promedios ───────────────────────────────────────────────────── */

/**
 * Promedio de lo que tiene nota, redondeado a un decimal.
 *
 * Lo que está sin registrar no entra: contarlo como cero hundiría el promedio
 * de un alumno al que todavía no se le corrigió nada.
 */
export function promedio(valores: (number | null)[]): number | null {
  const puestas = valores.filter((v): v is number => v !== null);
  if (!puestas.length) return null;
  const total = puestas.reduce((suma, v) => suma + v, 0);
  return Math.round((total / puestas.length) * 10) / 10;
}

/** Promedio de una competencia para un alumno, sobre sus criterios. */
export const promedioCompetencia = (
  notas: Record<string, number | null>,
  competencia: Competencia,
) => promedio(competencia.criterios.map((c) => notas[c.id] ?? null));

/** Promedio del curso para un alumno, sobre todas sus competencias. */
export const promedioCurso = (
  notas: Record<string, number | null>,
  competencias: Competencia[],
) =>
  promedio(
    competencias.flatMap((k) => k.criterios.map((c) => notas[c.id] ?? null)),
  );

/** Qué se lee en la celda: la nota, o un guion si no hay. */
export const etiquetaNota = (nota: number | null) =>
  nota === null ? "—" : String(nota);

/* ── Escala de logro ─────────────────────────────────────────────── */

/**
 * Nivel de logro (AD/A/B/C), con los mismos cortes que usa el backend
 * (`calificacion.entity.ts`, la fuente de `notas_periodo.logro`): AD 18–20,
 * A 11–17, B 8–10, C 0–7. Antes esta tabla no calculaba ningún logro —solo
 * mostraba el número—, y portal-alumnos usaba otros cortes para el mismo
 * cálculo, así que una nota podía leerse distinto en cada portal.
 */
export function logroDe(nota: number): string {
  if (nota >= 18) return "AD";
  if (nota >= NOTA_APROBATORIA) return "A";
  if (nota >= 8) return "B";
  return "C";
}

/** Color de la insignia de logro; mismo criterio visual que portal-alumnos. */
export function claseLogro(sigla: string): string {
  switch (sigla) {
    case "AD":
      return "bg-tertiary-container text-on-tertiary-container";
    case "A":
      return "bg-primary-container text-on-primary-container";
    case "B":
      return "bg-warning-container text-on-warning-container";
    default:
      return "bg-error-container text-on-error-container";
  }
}
