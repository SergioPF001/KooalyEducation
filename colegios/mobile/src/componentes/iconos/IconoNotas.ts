/* Generado por scripts/sincronizar-diseno.mjs desde
   apps/portal-alumnos/src/components/ui/IconoNotas.ts. No se edita a mano. */

import { createLucideIcon } from 'lucide-react-native'

/**
 * Hoja con la esquina doblada: el glifo de Notas en la navegación. Se arma con
 * `createLucideIcon` para que se comporte igual que el resto de iconos del
 * rail —`size`, `strokeWidth` y color por `currentColor`—.
 */
const IconoNotas = createLucideIcon('IconoNotas', [
  ['path', { d: 'M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5', key: 'hoja' }],
  ['path', { d: 'M22 10h-4c-3 0-4-1-4-4V2l8 8Z', key: 'doblez' }],
  ['path', { d: 'M7 13h6', key: 'linea-1' }],
  ['path', { d: 'M7 17h4', key: 'linea-2' }],
])

export default IconoNotas
