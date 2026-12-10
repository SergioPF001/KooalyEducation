/**
 * Cálculos de la libreta: promedios y escala de logro.
 *
 * Sigue el mismo modelo que el panel administrativo: cada curso se evalúa por
 * competencias —la sección general— y cada competencia por criterios, que son
 * las subsecciones donde se pone la nota. El promedio de la competencia sale
 * de sus criterios, y el del curso, de sus competencias.
 */

/** Escala vigesimal: nota máxima del sistema. */
export const NOTA_MAXIMA = 20;
/** Nota mínima aprobatoria. */
export const NOTA_APROBATORIA = 11;

export type Criterio = {
  id: string;
  label: string;
  nota: number | null;
  /** Cuándo se puso la nota (ISO); null sin nota o si el API no la mandó. */
  calificadoEn?: string | null;
};
export type Competencia = {
  id: string;
  label: string;
  criterios: Criterio[];
  /** El bloque de tareas calificadas: sus «criterios» son las tareas. */
  tareas?: boolean;
};

export type NotasCurso = {
  slug: string;
  curso: string;
  area: string;
  competencias: Competencia[];
};

/** Promedio de las notas registradas; `null` si no hay ninguna. */
export function promedio(valores: (number | null)[]): number | null {
  const notas = valores.filter((n): n is number => n !== null);
  if (!notas.length) return null;
  return (
    Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10
  );
}

/** Promedio de una competencia, a partir de sus criterios. */
export const promedioCompetencia = (c: Competencia) =>
  promedio(c.criterios.map((x) => x.nota));

/** Promedio de un curso, a partir de sus competencias. */
export const promedioCurso = (curso: NotasCurso) =>
  promedio(curso.competencias.map(promedioCompetencia));

/** Promedio de todos los cursos que ya tienen alguna nota. */
export const promedioGeneral = (cursos: NotasCurso[]) =>
  promedio(cursos.map(promedioCurso));

/** Promedio con un decimal, listo para mostrar. */
/** Conserva un decimal solo cuando la nota realmente lo necesita. */
export const formatearNota = (nota: number) =>
  Number.isInteger(nota) ? String(nota) : nota.toFixed(1);

export const etiquetaNota = (nota: number | null) =>
  nota === null ? "—" : formatearNota(nota);

/* ── Escala de logro ─────────────────────────────────────────────── */

export type Logro = {
  sigla: "AD" | "A" | "B" | "C";
  label: string;
  clase: string;
};

const LOGROS: Logro[] = [
  {
    sigla: "AD",
    label: "Logro destacado",
    clase: "bg-tertiary-container text-on-tertiary-container",
  },
  {
    sigla: "A",
    label: "Logro esperado",
    clase: "bg-primary-container text-on-primary-container",
  },
  {
    sigla: "B",
    label: "En proceso",
    clase: "bg-warning-container text-on-warning-container",
  },
  {
    sigla: "C",
    label: "En inicio",
    clase: "bg-error-container text-on-error-container",
  },
];

/**
 * Escala de logro: AD 18–20, A 11–17, B 8–10, C 0–7.
 *
 * Son los mismos cortes que usa el backend (`calificacion.entity.ts`) para
 * calcular `notas_periodo.logro`, que es lo que queda en el acta oficial: si
 * este cálculo local difiere, una nota de 12 podía leerse "A" en un portal y
 * "B" en otro.
 */
export function logroDe(nota: number | null): Logro | null {
  if (nota === null) return null;
  if (nota >= 18) return LOGROS[0];
  if (nota >= NOTA_APROBATORIA) return LOGROS[1];
  if (nota >= 8) return LOGROS[2];
  return LOGROS[3];
}

/**
 * El logro tal como lo manda el backend —una sigla— traducido a su estilo.
 *
 * Es el mismo catálogo que usa `logroDe`, así que un "A" oficial se pinta
 * igual que un "A" calculado en el cliente: la única diferencia es de dónde
 * sale el dato, no cómo se ve.
 */
export function logroPorSigla(sigla: string | null | undefined): Logro | null {
  if (!sigla) return null;
  return LOGROS.find((l) => l.sigla === sigla) ?? null;
}

/* ── Listados del panel lateral ──────────────────────────────────── */

type CriterioConContexto = Criterio & {
  curso: string;
  slug: string;
  competencia: string;
};

/**
 * Todos los criterios de todos los cursos, con su procedencia.
 *
 * Recibe la lista en vez de leerla de un módulo: ahora llega por red y no
 * existe todavía cuando este archivo se evalúa.
 */
function todosLosCriterios(cursos: NotasCurso[]): CriterioConContexto[] {
  return cursos.flatMap((c) =>
    c.competencias.flatMap((k) =>
      k.criterios.map((cr) => ({
        ...cr,
        curso: c.curso,
        slug: c.slug,
        competencia: k.label,
      })),
    ),
  );
}

/**
 * Las notas puestas más recientemente; es lo que abre el panel lateral.
 * Las fechas ISO en UTC se ordenan bien como texto. Una nota sin fecha
 * queda al final, y el empate se resuelve en el orden de la libreta.
 */
export const ultimasNotas = (cursos: NotasCurso[], cuantas: number) =>
  todosLosCriterios(cursos)
    .filter((c) => c.nota !== null)
    .sort((a, b) => {
      const fa = a.calificadoEn ?? "";
      const fb = b.calificadoEn ?? "";
      return fa === fb ? 0 : fa < fb ? 1 : -1;
    })
    .slice(0, cuantas);

/** Criterios que todavía no tienen nota puesta. */
export const sinCorregir = (cursos: NotasCurso[]) =>
  todosLosCriterios(cursos).filter((c) => c.nota === null);
