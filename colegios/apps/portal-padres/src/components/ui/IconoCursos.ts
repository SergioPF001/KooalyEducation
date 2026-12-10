import { createLucideIcon } from 'lucide-react'

/**
 * Casa con destello: el glifo de Cursos, la portada del portal. Se arma con
 * `createLucideIcon` para que se comporte igual que el resto de iconos del
 * rail —`size`, `strokeWidth` y color por `currentColor`—.
 */
const IconoCursos = createLucideIcon('IconoCursos', [
  [
    'path',
    {
      d: 'M22.28 6.91l-1.39.32c-.99.23-1.77 1-2 2l-.32 1.39c-.03.14-.25.14-.28 0l-.32-1.39c-.23-.99-1-1.77-2-2l-1.39-.32c-.14-.03-.14-.25 0-.28l1.39-.32c.99-.23 1.77-1 2-2l.32-1.39c.03-.14.25-.14.28 0l.32 1.39c.23.99 1 1.77 2 2l1.39.32c.14.03.14.25 0 .28Z',
      key: 'destello',
    },
  ],
  [
    'path',
    {
      d: 'M14.46 3.02c-1.44-1.12-3.47-1.12-4.91 0l-6 4.67C2.58 8.45 2.01 9.61 2.01 10.85V18c0 2.21 1.79 4 4 4h12c2.21 0 4-1.79 4-4v-7.15',
      key: 'casa',
    },
  ],
  ['path', { d: 'M12 15v3', key: 'puerta' }],
])

export default IconoCursos
