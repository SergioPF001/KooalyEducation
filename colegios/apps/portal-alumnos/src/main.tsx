import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { aplicarFaviconGuardado } from '@kooaly/api'

/* El logo del colegio en la pestaña, desde antes de iniciar sesión. */
aplicarFaviconGuardado()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
