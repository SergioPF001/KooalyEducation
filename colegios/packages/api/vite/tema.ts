import type { Plugin } from 'vite'
import { aplicarTemaInicial } from '../src/tema-inicial.ts'

export const codigoTemaInicial = `(${aplicarTemaInicial.toString()})();`

/** El mismo arranque del tema en login y en los cuatro portales. */
export function preferenciaTema(): Plugin {
  return {
    name: 'kooaly:tema-navegador',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{ tag: 'script', children: codigoTemaInicial, injectTo: 'head-prepend' }],
    },
  }
}
