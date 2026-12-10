import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const recursos = {
  'favicon.png': new URL('../assets/favicon.png', import.meta.url),
}

/** La identidad de marca se mantiene una sola vez para todas las aplicaciones. */
export function faviconCompartido(): Plugin {
  return {
    name: 'kooaly:favicon',
    configureServer(server) {
      server.watcher.add(Object.values(recursos).map(url => fileURLToPath(url)))
      server.middlewares.use((req, res, next) => {
        const ruta = (req.url ?? '').split('?')[0]
        const recurso = Object.entries(recursos).find(([nombre]) =>
          ruta === `/${nombre}` || ruta === `${server.config.base}${nombre}`)
        if (!recurso) return next()
        const archivo = recurso[1]
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'no-cache')
        res.end(readFileSync(archivo))
      })
    },
    buildStart() {
      for (const [fileName, archivo] of Object.entries(recursos)) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(archivo) })
      }
    },
  }
}
