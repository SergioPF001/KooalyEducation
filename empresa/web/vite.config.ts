import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * El panel llama a la API por `/api`, en el mismo origen: en desarrollo Vite
 * reenvía a empresa-api (:3100); en producción lo hace el proxy inverso. Así
 * la cookie de sesión es de primera parte y no hace falta CORS.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const api = env.EMPRESA_API_URL || 'http://localhost:3100'
  return {
    // En producción el panel comparte dominio con la landing y vive bajo una ruta (`/panel/`).
    base: env.VITE_BASE || '/',
    plugins: [tailwindcss(), react()],
    server: {
      port: 5178,
      strictPort: true,
      proxy: { '/api': { target: api, changeOrigin: false } },
    },
    preview: { port: 5178, proxy: { '/api': { target: api, changeOrigin: false } } },
  }
})
