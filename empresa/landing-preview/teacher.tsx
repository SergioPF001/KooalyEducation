import React, { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ContextoSesion } from '../../colegios/packages/api/src/sesion'
import { ContextoInstitucion } from '../../colegios/packages/api/src/institucion/contexto'
import { actor, perfil, usuario } from './demo-teacher'
import './teacher.css'

const original = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = String(input)
  if (!url.includes('/api/v1/')) return original(input, init)
  const data = url.includes('/mi-perfil') ? perfil : url.includes('/cartelera/vigentes') ? [] : url.includes('/encuesta') ? { abierta: false } : []
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}
const view = new URLSearchParams(location.search).get('vista') ?? 'clases'
const rutas = { clases: '/home', actividades: '/tareas', calificaciones: '/calificaciones', horario: '/horario', mensajeria: '/mensajes', foro: '/foro', materiales: '/clases/matematica/material', correccion: '/clases/matematica/tarea/tarea-1' }
const paginas = {
  clases: () => import('../../colegios/apps/portal-profesores/src/pages/dashboard/HomePage'),
  actividades: () => import('../../colegios/apps/portal-profesores/src/pages/tareas/TareasPage'),
  calificaciones: () => import('../../colegios/apps/portal-profesores/src/pages/calificaciones/CalificacionesPage'),
  horario: () => import('../../colegios/apps/portal-profesores/src/pages/schedule/HorarioPage'),
  mensajeria: () => import('../../colegios/apps/portal-profesores/src/pages/messages/MensajeriaPage'),
  foro: () => import('../../colegios/apps/portal-profesores/src/pages/forum/ForoPage'),
  materiales: () => import('../../colegios/apps/portal-profesores/src/pages/clases/CursoMaterialPage'),
  correccion: () => import('../../colegios/apps/portal-profesores/src/pages/clases/TareaRevisionPage'),
}
const Pagina = React.lazy(paginas[view] ?? paginas.clases)
document.documentElement.classList.remove('dark')
createRoot(document.getElementById('root')!).render(
  <ContextoSesion value={{ usuario, actor, comprobando: false, puede: () => true, salir: async () => {} } as never}>
    <ContextoInstitucion value={{ datos: null, logo: null, logoOscuro: null, cargando: false, bajandoLogo: false, bajandoLogoOscuro: false, recargar() {}, aplicar() {} } as never}>
      <MemoryRouter initialEntries={[rutas[view] ?? '/home']}><Suspense fallback={null}><Pagina /></Suspense></MemoryRouter>
    </ContextoInstitucion>
  </ContextoSesion>,
)
