import { faviconCompartido } from '../../packages/api/vite/favicon.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { recursosPdfjs, seguridadWeb, preferenciaTema, unidadUnica } from '@kooaly/api/vite'

export default defineConfig(({ mode }) => ({
  /* `recursosPdfjs` sirve las fuentes y decodificadores que el visor de PDF
     pide por URL: la vista previa de los adjuntos de Actividades lo usa. */
  plugins: [unidadUnica(), preferenciaTema(), faviconCompartido(), seguridadWeb(), tailwindcss(), react(), recursosPdfjs()],
  // Puerto fijo: el backend autoriza estos origenes por CORS uno a uno.
  // Sin strictPort, un 5173 ocupado hace que Vite salte al siguiente y el
  // portal quede fuera de la lista sin mas aviso que un fallo de CORS.
  base: mode === 'network' ? '/admin/' : '/',
  /* En este portal, el preempaquetado de Vite metía una copia entera de React
     dentro del de Lottie (los otros tres lo importan del compartido). Con dos
     React, la animación del acceso central rompía con «Cannot read
     properties of null (reading 'useRef')» y la pantalla de login no
     cargaba en desarrollo. Servido sin preempaquetar, usa el React de la app. */
  optimizeDeps: { exclude: ['@lottiefiles/dotlottie-react'] },
  server: {
    port: 5176,
    strictPort: true,
     // The network proxy does not need Vite's browser HMR socket.
     ...(mode === 'network' ? { hmr: false } : {}),
  },
}))
