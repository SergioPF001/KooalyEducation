/**
 * Iniciales de un nombre: dos letras como mucho.
 *
 * En archivo aparte del retrato porque la recarga en caliente de Vite solo
 * funciona cuando un módulo exporta únicamente componentes; mezclar el
 * componente con esta función obliga a recargar la página entera en cada
 * cambio.
 */
export function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}
