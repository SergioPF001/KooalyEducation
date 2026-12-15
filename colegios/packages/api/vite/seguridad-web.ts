import { loadEnv, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { codigoTemaInicial } from './tema.ts'

/** La CSP de la API no protege el HTML del portal. Se comparte entre los cuatro
 * portales, como cabecera en dev/preview y meta en los artefactos estáticos.
 */
export function seguridadWeb(): Plugin {
  let csp = ''
  let desarrollo = false
  return {
    name: 'kooaly:seguridad-web',
    config(_config, entorno) { desarrollo = entorno.command === 'serve' && !entorno.isPreview },
    configResolved(config) {
      // Solo hashes de scripts inline del HTML fuente confiable (tema inicial).
      // No se autoriza unsafe-inline en los bundles de producción.
      const html = readFileSync(resolve(config.root, 'index.html'), 'utf8')
      const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .filter((m) => !/\bsrc\s*=/.test(m[1]) && m[2].trim())
        .map((m) => m[2])
      if (config.plugins.some(plugin => plugin.name === 'kooaly:tema-navegador')) scripts.push(codigoTemaInicial)
      const hashes = scripts.map(script => `'sha256-${createHash('sha256').update(script).digest('base64')}'`).join(' ')
      const env = loadEnv(config.mode, config.envDir, 'VITE_')
      const api = env.VITE_API_URL ?? (config.mode === 'network' ? '' : 'http://localhost:3000/api/v1')
      let origenApi = ''
      let origenSocket = ''
      if (/^https?:\/\//.test(api)) {
        const url = new URL(api)
        origenApi = url.origin
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
        origenSocket = url.origin
      }
      csp = [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self' https://*.micuentaweb.pe",
        `script-src 'self' 'wasm-unsafe-eval' https://static.micuentaweb.pe ${desarrollo ? "'unsafe-inline'" : hashes}`,
        "style-src 'self' 'unsafe-inline' https://static.micuentaweb.pe https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com https://static.micuentaweb.pe",
        "img-src 'self' blob: data: https:",
        "media-src 'self' blob: https:",
        "worker-src 'self' blob:",
        // 3DS de tarjetas y videos educativos tienen orígenes HTTPS variables;
        // sus scripts quedan aislados en el iframe, nunca autorizados en el portal.
        "frame-src 'self' blob: https:",
        // `data:`: el generador de libretas carga de ahí su motor de maquetado,
        // incrustado en el propio paquete; no sale nada del navegador.
        `connect-src 'self' blob: data: ${origenApi} ${origenSocket} https://*.micuentaweb.pe${desarrollo ? ' ws://localhost:* ws://127.0.0.1:*' : ''}`,
      ].join('; ')
    },
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Content-Security-Policy', `${csp}; frame-ancestors 'self'`)
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Content-Security-Policy', `${csp}; frame-ancestors 'self'`)
        res.setHeader('X-Content-Type-Options', 'nosniff')
        next()
      })
    },
    transformIndexHtml() {
      if (desarrollo) return []
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }]
    },
  }
}
