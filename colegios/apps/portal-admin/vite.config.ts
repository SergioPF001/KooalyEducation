import { faviconCompartido } from '../../packages/api/vite/favicon.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { recursosPdfjs, seguridadWeb, preferenciaTema } from '@kooaly/api/vite'

export default defineConfig(({ mode }) => ({
  /* `recursosPdfjs` sirve las fuentes y decodificadores que el visor de PDF
     pide por URL: la vista previa de los adjuntos de Actividades lo usa. */
  plugins: [preferenciaTema(), faviconCompartido(), seguridadWeb(), tailwindcss(), react(), recursosPdfjs()],
  // Puerto fijo: el backend autoriza estos origenes por CORS uno a uno.
  // Sin strictPort, un 5173 ocupado hace que Vite salte al siguiente y el
  // portal quede fuera de la lista sin mas aviso que un fallo de CORS.
  base: mode === 'network' ? '/admin/' : '/',
  server: {
    port: 5176,
    strictPort: true,
     // The network proxy does not need Vite's browser HMR socket.
     ...(mode === 'network' ? { hmr: false } : {}),
  },
}))
