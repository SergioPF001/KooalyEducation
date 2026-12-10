import { createLucideIcon } from 'lucide-react'

/**
 * Dos personas con destello: el glifo de Mis hijos en la navegación. El
 * original venía relleno (el trazo ya expandido a contorno); aquí está
 * redibujado sobre la línea media de ese contorno para que lo pinte
 * `strokeWidth`, como al resto de iconos del rail.
 */
const IconoHijos = createLucideIcon('IconoHijos', [
  [
    'path',
    {
      d: 'M7.47 19.6l-1.01.24c-.73.16-1.3.73-1.46 1.46l-.24 1.01c-.02.1-.18.1-.2 0l-.24-1.01c-.16-.73-.73-1.3-1.46-1.46l-1.01-.24c-.1-.02-.1-.18 0-.2l1.01-.24c.73-.16 1.3-.73 1.46-1.46l.24-1.01c.02-.1.18-.1.2 0l.24 1.01c.16.73.73 1.3 1.46 1.46l1.01.24c.1.02.1.18 0 .2Z',
      key: 'destello',
    },
  ],
  ['circle', { cx: '9', cy: '6.44', r: '4.44', key: 'cabeza' }],
  ['path', { d: 'M16.41 4.01a3.5 3.5 0 0 1 0 7', key: 'cabeza-2' }],
  [
    'path',
    {
      d: 'M9 21.82c2 .01 3.82-.49 5.17-1.38 1.17-.79 1.81-1.83 1.81-2.95 0-1.11-.65-2.15-1.81-2.92-1.37-.91-3.21-1.42-5.17-1.38-1.01.02-2 .18-2.91.47-.38.12-.74.26-1.09.43',
      key: 'cuerpo',
    },
  ],
  [
    'path',
    {
      d: 'M18.39 13.99c.75.17 1.4.46 1.93.86.74.57 1.16 1.33 1.16 2.14 0 .8-.42 1.57-1.17 2.13-.44.34-1.2.68-2.01.88',
      key: 'cuerpo-2',
    },
  ],
])

export default IconoHijos
