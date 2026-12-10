import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const preparacion = fileURLToPath(new URL('./vitest.setup.ts', import.meta.url))

/**
 * Pruebas del frontend web: el paquete compartido y los cuatro portales.
 *
 * El backend sigue con Jest (`npm run test:backend`) y la app con jest-expo
 * (`npm run test:movil`): cada uno usa el corredor que entiende su
 * empaquetador. Aquí todo corre en jsdom porque casi todo lo que vale la pena
 * probar toca `window`, `fetch` o el árbol de React.
 */
const proyecto = (nombre: string, raiz: string) => ({
  plugins: [react()],
  // Una sola copia de React aunque el código compartido se resuelva por otra ruta
  // (colegios/packages/api): con dos, los hooks fallan con «reading 'useState'».
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    name: nombre,
    root: raiz,
    environment: 'jsdom',
    include: ['src/**/*.spec.{ts,tsx}'],
    setupFiles: [preparacion],
    restoreMocks: true,
    unstubGlobals: true,
  },
})

export default defineConfig({
  test: {
    projects: [
      proyecto('api', './colegios/packages/api'),
      proyecto('alumnos', './colegios/apps/portal-alumnos'),
      proyecto('profesores', './colegios/apps/portal-profesores'),
      proyecto('padres', './colegios/apps/portal-padres'),
      proyecto('admin', './colegios/apps/portal-admin'),
    ],
    coverage: {
      provider: 'v8',
      include: ['colegios/packages/api/src/**', 'colegios/apps/*/src/**'],
      exclude: ['**/*.spec.{ts,tsx}', '**/assets/**'],
    },
  },
})
