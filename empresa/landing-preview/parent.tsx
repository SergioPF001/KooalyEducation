import React, { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ContextoSesion } from '../../colegios/packages/api/src/sesion'
import { ContextoInstitucion } from '../../colegios/packages/api/src/institucion/contexto'
import { ChildProvider } from '../../colegios/apps/portal-padres/src/context/ChildContext'
import { actor, perfil, usuario } from './demo-parent'
import './parent.css'

const original = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = String(input)
  if (!url.includes('/api/v1/')) return original(input, init)
  const data = url.includes('/mi-perfil') ? perfil : url.includes('/cartelera/vigentes') ? [] : url.includes('/encuesta') ? { abierta: false } : []
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}
const view = new URLSearchParams(location.search).get('vista') ?? 'cursos'
const rutas = { cursos: '/home', notas: '/notas', horario: '/horario', pagos: '/pagos', mensajeria: '/mensajes' }
const paginas = {
  cursos: () => import('../../colegios/apps/portal-padres/src/pages/dashboard/HomePage'),
  notas: () => import('../../colegios/apps/portal-padres/src/pages/grades/NotasPage'),
  horario: () => import('../../colegios/apps/portal-padres/src/pages/schedule/HorarioPage'),
  pagos: () => import('../../colegios/apps/portal-padres/src/pages/payments/PagosPage'),
  mensajeria: () => import('../../colegios/apps/portal-padres/src/pages/messages/MensajesPage'),
}
const Pagina = React.lazy(paginas[view] ?? paginas.cursos)
document.documentElement.classList.remove('dark')
createRoot(document.getElementById('root')!).render(
  <ContextoSesion value={{ usuario, actor, comprobando: false, puede: () => true, salir: async () => {} } as never}>
    <ContextoInstitucion value={{ datos: null, logo: null, logoOscuro: null, cargando: false, bajandoLogo: false, bajandoLogoOscuro: false, recargar() {}, aplicar() {} } as never}>
      <ChildProvider><MemoryRouter initialEntries={[rutas[view] ?? '/home']}><Suspense fallback={null}><Pagina /></Suspense></MemoryRouter></ChildProvider>
    </ContextoInstitucion>
  </ContextoSesion>,
)
