import { BookOpen, Code2, FlaskConical, GraduationCap, Landmark, Palette, Sigma, type LucideIcon } from 'lucide-react-native';
import type { Tema } from '@/tema/tema';
import type { NotasCurso } from './index';

/**
 * Cálculos de la libreta y escala de logro, los de `data/notas.ts` de la web:
 * el promedio de la competencia sale de sus criterios y el del curso, de sus
 * competencias. Los cortes de logro son los del backend.
 */

export const NOTA_MAXIMA = 20;
export const NOTA_APROBATORIA = 11;

export function promedio(valores: (number | null)[]): number | null {
  const notas = valores.filter((n): n is number => n !== null);
  if (!notas.length) return null;
  return Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10;
}

export const promedioCompetencia = (c: NotasCurso['competencias'][number]) => promedio(c.criterios.map((x) => x.nota));
export const promedioCurso = (curso: NotasCurso) => promedio(curso.competencias.map(promedioCompetencia));

export const formatearNota = (nota: number) => (Number.isInteger(nota) ? String(nota) : nota.toFixed(1));
export const etiquetaNota = (nota: number | null) => (nota === null ? '—' : formatearNota(nota));

export interface Logro {
  sigla: 'AD' | 'A' | 'B' | 'C';
  label: string;
}

const LOGROS: Logro[] = [
  { sigla: 'AD', label: 'Logro destacado' },
  { sigla: 'A', label: 'Logro esperado' },
  { sigla: 'B', label: 'En proceso' },
  { sigla: 'C', label: 'En inicio' },
];

/** AD 18–20, A 11–17, B 8–10, C 0–7: los mismos cortes del acta. */
export function logroDe(nota: number | null): Logro | null {
  if (nota === null) return null;
  if (nota >= 18) return LOGROS[0] ?? null;
  if (nota >= NOTA_APROBATORIA) return LOGROS[1] ?? null;
  if (nota >= 8) return LOGROS[2] ?? null;
  return LOGROS[3] ?? null;
}

export const logroPorSigla = (sigla: string | null | undefined): Logro | null =>
  sigla ? (LOGROS.find((l) => l.sigla === sigla) ?? null) : null;

/** El par de colores de cada logro: el pastel y su texto. */
export function coloresLogro(c: Tema['c'], logro: Logro | null): { fondo: string; texto: string } {
  switch (logro?.sigla) {
    case 'AD':
      return { fondo: c.tertiaryContainer, texto: c.onTertiaryContainer };
    case 'A':
      return { fondo: c.primaryContainer, texto: c.onPrimaryContainer };
    case 'B':
      return { fondo: c.warningContainer, texto: c.onWarningContainer };
    case 'C':
      return { fondo: c.errorContainer, texto: c.onErrorContainer };
    default:
      return { fondo: c.surfaceContainer, texto: c.onSurfaceVariant };
  }
}

interface CriterioConContexto {
  id: string;
  label: string;
  nota: number | null;
  curso: string;
  competencia: string;
}

function todosLosCriterios(cursos: NotasCurso[]): CriterioConContexto[] {
  return cursos.flatMap((c) =>
    c.competencias.flatMap((k) =>
      k.criterios.map((cr) => ({ ...cr, curso: c.curso, competencia: k.label })),
    ),
  );
}

export const ultimasNotas = (cursos: NotasCurso[], cuantas: number) =>
  todosLosCriterios(cursos)
    .filter((c) => c.nota !== null)
    .sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0))
    .slice(0, cuantas);

export const sinCorregir = (cursos: NotasCurso[]) => todosLosCriterios(cursos).filter((c) => c.nota === null);

/* ── Áreas ──────────────────────────────────────────────────────── */

type ClaveArea = 'artes' | 'matematicas' | 'ciencias' | 'computacion' | 'sociales' | 'comunicacion';

const ICONOS: Record<ClaveArea, LucideIcon> = {
  artes: Palette,
  matematicas: Sigma,
  ciencias: FlaskConical,
  computacion: Code2,
  sociales: Landmark,
  comunicacion: BookOpen,
};

/** Cómo se reconoce cada área por el comienzo de su nombre; «sociales» antes que «ciencia». */
const PREFIJOS: [string, ClaveArea][] = [
  ['ciencias sociales', 'sociales'],
  ['sociales', 'sociales'],
  ['matem', 'matematicas'],
  ['arte', 'artes'],
  ['ciencia', 'ciencias'],
  ['comput', 'computacion'],
  ['comunic', 'comunicacion'],
];

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** El glifo y el par de colores del área (`estiloArea`); lo desconocido va en gris. */
export function estiloArea(c: Tema['c'], area: string): { Icono: LucideIcon; fondo: string; color: string } {
  const clave = PREFIJOS.find(([prefijo]) => normalizar(area).startsWith(prefijo))?.[1];
  if (!clave) return { Icono: GraduationCap, fondo: c.surfaceContainer, color: c.onSurfaceVariant };
  const colores: Record<ClaveArea, [string, string]> = {
    artes: [c.areaArtesContainer, c.areaArtes],
    matematicas: [c.areaMatematicasContainer, c.areaMatematicas],
    ciencias: [c.areaCienciasContainer, c.areaCiencias],
    computacion: [c.areaComputacionContainer, c.areaComputacion],
    sociales: [c.areaSocialesContainer, c.areaSociales],
    comunicacion: [c.areaComunicacionContainer, c.areaComunicacion],
  };
  const [fondo, color] = colores[clave];
  return { Icono: ICONOS[clave], fondo, color };
}
