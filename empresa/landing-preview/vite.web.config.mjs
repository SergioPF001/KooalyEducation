import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('./', import.meta.url));
const repo = fileURLToPath(new URL('../../', import.meta.url));
const api = fileURLToPath(new URL('../../colegios/packages/api/src/index.ts', import.meta.url));
export default defineConfig({ root, cacheDir: `${repo}/node_modules/.vite-showcase-web`, publicDir: `${repo}/empresa/landing/public`, plugins: [
  { name: 'demo-hooks', enforce: 'pre', resolveId(source, importer) {
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-alumnos/') && /(?:^|\/)datos\/curso$/.test(source)) return `${root}/demo-student-course.ts`;
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-alumnos/') && /(?:^|\/)datos$/.test(source)) return `${root}/demo.ts`;
  } }, tailwindcss(), react(),
], resolve: { alias: { '@kooaly/api': api }, dedupe: ['react', 'react-dom'] }, optimizeDeps: { entries: ['web.html'] }, server: { host: '127.0.0.1', port: 5188, strictPort: true, fs: { allow: [repo] } } });
