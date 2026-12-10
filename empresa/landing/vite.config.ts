import { faviconCompartido } from '../../colegios/packages/api/vite/favicon.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { recursosPdfjs } from '../../colegios/packages/api/vite/recursos-pdfjs.ts'
import { demoPortal } from './demo/plugin.ts'

export default defineConfig({
  plugins: [faviconCompartido(), demoPortal(), tailwindcss(), react(), recursosPdfjs()],
  build: { rollupOptions: { input: { main: 'index.html', demo: 'portal-demo.html' } } },
  server: { port: 5177, strictPort: true },
})
