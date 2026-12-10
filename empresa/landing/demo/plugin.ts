import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
const file = (name: string) => fileURLToPath(new URL('./' + name, import.meta.url))

/** These substitutions belong exclusively to the isolated demonstration entry.
 * Screens, CSS, icons and readers are always imported from the real portal. */
export function demoPortal(): Plugin {
  return { name: 'kooaly:workflow-demo', enforce: 'pre', resolveId(source, importer) {
    const path = importer?.replaceAll('\\', '/') ?? ''
    if (path.includes('/apps/portal-alumnos/')) {
      if (source.endsWith('/components/mensajeria/Redactor')) return file('redactor.tsx')
      if (/(?:^|\/)datos$/.test(source)) return file('datos.ts')
      if (source.endsWith('/datos/curso')) return file('curso.ts')
      if (source.endsWith('/datos/evaluacion')) return file('evaluacion.ts')
      if (source === '@kooaly/api') return file('api.ts')
    }
    if (path.includes('/packages/api/src/') && (source === './estado' && path.includes('/nexa/') || source.endsWith('/nexa/estado'))) return file('nexa.ts')
  } }
}
