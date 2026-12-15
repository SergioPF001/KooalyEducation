import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('./', import.meta.url))
const repo = fileURLToPath(new URL('../../', import.meta.url))
const api = fileURLToPath(new URL('../../colegios/packages/api/src/index.ts', import.meta.url))
export default defineConfig({ root, cacheDir: `${repo}/node_modules/.vite-showcase-parent`, publicDir: `${repo}/empresa/landing/public`, plugins: [
  { name: 'demo-parent', enforce: 'pre', resolveId(source, importer) {
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-padres/') && /(?:^|\/)datos$/.test(source)) return `${root}/demo-parent.ts`
  } }, tailwindcss(), react(),
], resolve: { alias: { '@kooaly/api': api }, dedupe: ['react', 'react-dom'] }, optimizeDeps: { entries: ['parent.html'] }, server: { host: '127.0.0.1', port: 5191, strictPort: true, fs: { allow: [repo] } } })
