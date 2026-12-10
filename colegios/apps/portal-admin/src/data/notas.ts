/**
 * Aritmética y formato de notas: promedios, escala y nivel de logro.
 *
 * Las notas en sí —quién sacó qué en cada criterio— salen del backend
 * (`useMatrizNotas`, `useAlumnosDeAula`); acá solo queda lo que es cálculo
 * puro y no depende de dónde vengan los números.
 */

/** Nota mínima aprobatoria. */
export const NOTA_APROBATORIA = 11

/** Promedio de las notas registradas; `null` si no hay ninguna. */
export function promedio(valores: (number | null)[]): number | null {
  const notas = valores.filter((n): n is number => n !== null)
  if (notas.length === 0) return null
  return Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10
}

/** Promedio con un decimal, listo para mostrar. */
export function etiquetaNota(nota: number | null) {
  return nota === null ? '—' : nota.toFixed(1)
}

export type Logro = { sigla: 'AD' | 'A' | 'B' | 'C'; label: string; clase: string }

const LOGROS: Logro[] = [
  { sigla: 'AD', label: 'Logro destacado', clase: 'bg-tertiary-container text-tertiary' },
  { sigla: 'A', label: 'Logro esperado', clase: 'bg-primary-container text-on-primary-container' },
  { sigla: 'B', label: 'En proceso', clase: 'bg-warning-container text-warning' },
  { sigla: 'C', label: 'En inicio', clase: 'bg-error-container text-error' },
]

/** Escala de logro del currículo: AD 18–20, A 14–17, B 11–13, C 0–10. */
export function logroDe(nota: number | null): Logro | null {
  if (nota === null) return null
  if (nota >= 18) return LOGROS[0]
  if (nota >= 14) return LOGROS[1]
  if (nota >= NOTA_APROBATORIA) return LOGROS[2]
  return LOGROS[3]
}
