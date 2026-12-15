import { faviconCompartido } from '../../packages/api/vite/favicon.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { recursosPdfjs, seguridadWeb, preferenciaTema, unidadUnica } from '@kooaly/api/vite'

export default defineConfig(({ mode }) => ({
  /* `recursosPdfjs` sirve las fuentes y decodificadores que el visor de PDF
     pide por URL; vive con el visor en `@kooaly/api`. */
  plugins: [unidadUnica(), preferenciaTema(), faviconCompartido(), seguridadWeb(), tailwindcss(), react(), recursosPdfjs()],
  // Puerto fijo: el backend autoriza estos origenes por CORS uno a uno.
  // Sin strictPort, un 5173 ocupado hace que Vite salte al siguiente y el
  // portal quede fuera de la lista sin mas aviso que un fallo de CORS.
  base: mode === 'network' ? '/profesor/' : '/',
  server: {
    port: 5175,
    strictPort: true,
     // The network proxy does not need Vite's browser HMR socket.
     ...(mode === 'network' ? { hmr: false } : {}),
  },
}))
