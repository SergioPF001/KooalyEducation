/* Generado por scripts/sincronizar-diseno.mjs desde
   apps/portal-alumnos/src/components/ui/IconoHorario.ts. No se edita a mano. */

import { createLucideIcon } from 'lucide-react-native'

/**
 * Calendario con días marcados: el glifo de Horario en la navegación. Se arma
 * con `createLucideIcon` para que se comporte igual que el resto de iconos del
 * rail —`size`, `strokeWidth` y color por `currentColor`—.
 */
const IconoHorario = createLucideIcon('IconoHorario', [
  ['path', { d: 'M8 2v3', key: 'anilla-1' }],
  ['path', { d: 'M16 2v3', key: 'anilla-2' }],
  ['path', { d: 'M3.5 9.09h17', key: 'cabecera' }],
  [
    'path',
    {
      d: 'M21 8.5V17c0 3-1.5 5-5 5H8c-3.5 0-5-2-5-5V8.5c0-3 1.5-5 5-5h8c3.5 0 5 2 5 5Z',
      key: 'hoja',
    },
  ],
  ['path', { d: 'M11.996 13.7h.009', key: 'dia-1' }],
  ['path', { d: 'M8.294 13.7h.009', key: 'dia-2' }],
  ['path', { d: 'M8.294 16.7h.009', key: 'dia-3' }],
])

export default IconoHorario
