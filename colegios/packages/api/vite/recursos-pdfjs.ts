export { faviconCompartido } from './favicon.ts'
export { preferenciaTema } from './tema.ts'
export { unidadUnica } from './unidad-windows.ts'
import { cpSync, createReadStream, existsSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'
export { seguridadWeb } from './seguridad-web.ts'

/**
 * Sirve los recursos de pdf.js en `/pdfjs/`: fuentes estándar, tablas de
 * caracteres, decodificadores wasm y perfiles de color.
 *
 * pdf.js los pide por URL cuando un documento los necesita —una separata con
 * Helvetica sin incrustar, un escaneo en JPEG 2000—, así que no pueden ir en
 * el bundle. En desarrollo se leen de `node_modules` y al construir se copian
 * a `dist`: no queda una segunda copia que mantener al actualizar pdf.js.
 *
 * Vive con el visor, en `@kooaly/api`, y lo registra cada portal que lo usa.
 */
export function recursosPdfjs(): Plugin {
  const raiz = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const carpetas = ['cmaps', 'standard_fonts', 'wasm', 'iccs']
  let salida = ''

  return {
    name: 'kooaly:recursos-pdfjs',
    configResolved(config) {
      salida = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      /* En la red el portal vive bajo un prefijo —`/profesor/`— y pdf.js pide
         `/profesor/pdfjs/…`: se atiende en la raíz y bajo la base del portal. */
      const base = server.config.base.replace(/\/$/, '')
      const prefijos = [...new Set(['/pdfjs', `${base}/pdfjs`])]
      for (const prefijo of prefijos) server.middlewares.use(prefijo, (peticion, respuesta, siguiente) => {
        const relativa = decodeURIComponent((peticion.url ?? '').split('?')[0] ?? '')
        const ruta = resolve(raiz, `.${relativa}`)

        /* Solo lo que está dentro de las cuatro carpetas: sin esto, un
           `../` bastaría para leer cualquier archivo de node_modules. */
        const permitida = carpetas.some(c => ruta.startsWith(join(raiz, c) + sep))
        if (!permitida || !existsSync(ruta) || !statSync(ruta).isFile()) {
          siguiente()
          return
        }

        respuesta.setHeader(
          'Content-Type',
          ruta.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'
        )
        createReadStream(ruta).pipe(respuesta)
      })
    },
    writeBundle() {
      for (const carpeta of carpetas) {
        cpSync(join(raiz, carpeta), join(salida, 'pdfjs', carpeta), { recursive: true })
      }
    },
  }
}
