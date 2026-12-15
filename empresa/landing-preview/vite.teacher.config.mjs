import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('./', import.meta.url))
const repo = fileURLToPath(new URL('../../', import.meta.url))
const api = fileURLToPath(new URL('../../colegios/packages/api/src/index.ts', import.meta.url))
export default defineConfig({ root, cacheDir: `${repo}/node_modules/.vite-showcase-teacher`, publicDir: `${repo}/empresa/landing/public`, plugins: [
  { name: 'demo-teacher', enforce: 'pre', resolveId(source, importer) {
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-profesores/') && /(?:^|\/)datos\/material$/.test(source)) return `${root}/demo-teacher-material.ts`
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-profesores/') && /(?:^|\/)datos\/revision$/.test(source)) return `${root}/demo-teacher-revision.ts`
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-profesores/') && /(?:^|\/)datos$/.test(source)) return `${root}/demo-teacher.ts`
  } }, tailwindcss(), react(),
], resolve: { alias: { '@kooaly/api': api }, dedupe: ['react', 'react-dom'] }, optimizeDeps: { entries: ['teacher.html'] }, server: { host: '127.0.0.1', port: 5190, strictPort: true, fs: { allow: [repo] } } })
