import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('./', import.meta.url));
const repo = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({ root, cacheDir: `${repo}/node_modules/.vite-showcase-web`, publicDir: `${repo}/empresa/landing/public`, plugins: [
  { name: 'demo-hooks', enforce: 'pre', resolveId(source, importer) {
    if (importer?.replaceAll('\\', '/').includes('/apps/portal-alumnos/') && /(?:^|\/)datos$/.test(source)) return `${root}/demo.ts`;
  } }, tailwindcss(), react(),
], server: { host: '127.0.0.1', port: 5188, strictPort: true, fs: { allow: [repo] } } });
