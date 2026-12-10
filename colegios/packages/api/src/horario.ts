/**
 * Convierte las pausas institucionales en una franja semanal para los
 * calendarios. La base conserva el día configurado por administración —útil
 * para auditoría y edición—, pero un receso o almuerzo no depende de una
 * asignatura: siempre aplica de lunes a viernes.
 *
 * También se absorben filas equivalentes cuando una institución las haya
 * registrado una por día. Así no se dibujan cinco franjas superpuestas ni se
 * obliga a migrar datos existentes.
 */
export function normalizarPausasSemanales<
  T extends {
    tipo: 'clase' | 'receso' | 'almuerzo'
    dia: number | null
    inicio: number
    fin: number
  },
>(bloques: readonly T[]): T[] {
  const pausasVistas = new Set<string>()

  return bloques.flatMap(bloque => {
    if (bloque.tipo === 'clase') return [bloque]

    const clave = `${bloque.tipo}:${bloque.inicio}:${bloque.fin}`
    if (pausasVistas.has(clave)) return []
    pausasVistas.add(clave)

    return [{ ...bloque, dia: null }]
  })
}
