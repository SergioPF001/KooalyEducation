import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('./', import.meta.url))
const repo = fileURLToPath(new URL('../../', import.meta.url))
const api = fileURLToPath(new URL('../../colegios/packages/api/src/index.ts', import.meta.url))
export default defineConfig({ root, cacheDir: `${repo}/node_modules/.vite-showcase-admin`, publicDir: `${repo}/empresa/landing/public`, plugins: [
  { name: 'demo-admin', enforce: 'pre', resolveId(source, importer) {
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-admin/src/components/boleta/') && source === './useDatosBoleta') return `${root}/demo-admin-boleta.ts`
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-admin/') && /(?:^|\/)datos$/.test(source)) return `${root}/demo-admin.ts`
  } }, tailwindcss(), react(),
], resolve: { alias: { '@kooaly/api': api }, dedupe: ['react', 'react-dom'] }, optimizeDeps: { entries: ['admin.html'] }, server: { host: '127.0.0.1', port: 5192, strictPort: true, fs: { allow: [repo] } } })
