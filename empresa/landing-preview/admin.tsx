import React, { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ContextoSesion } from '../../colegios/packages/api/src/sesion'
import { ContextoInstitucion } from '../../colegios/packages/api/src/institucion/contexto'
import { actor, institucion, perfil, usuario } from './demo-admin'
import './admin.css'

const original = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = String(input)
  if (!url.includes('/api/v1/')) return original(input, init)
  let data: unknown = []
  if (url.includes('/mi-perfil')) data = perfil
  else if (url.includes('/cartelera/vigentes')) data = []
  else if (url.includes('/institucion/periodos')) data = { anioLectivoId: 'anio-2026', anio: 2026, tipo: 'bimestre', periodos: [
    { id: 'periodo-1', numero: 1, nombre: 'I Bimestre', iniciaEn: '2026-03-01', terminaEn: '2026-05-15', cerradoEn: null, registros: 28 },
    { id: 'periodo-2', numero: 2, nombre: 'II Bimestre', iniciaEn: '2026-05-16', terminaEn: '2026-07-31', cerradoEn: null, registros: 0 },
    { id: 'periodo-3', numero: 3, nombre: 'III Bimestre', iniciaEn: '2026-08-01', terminaEn: '2026-10-15', cerradoEn: null, registros: 0 },
    { id: 'periodo-4', numero: 4, nombre: 'IV Bimestre', iniciaEn: '2026-10-16', terminaEn: '2026-12-20', cerradoEn: null, registros: 0 },
  ] }
  else if (url.includes('/clases/google-workspace')) data = { dominio: null, verificadoEn: null, clienteId: 'demo', permisos: [] }
  else if (url.endsWith('/cartelera')) data = [{ id: 'anuncio-demo', diseno: 'tarjeta', posicionImagen: 'izquierda', titulo: '¡Hola! Soy Nexa, tu asistente de IA', descripcion: 'Nexa te ayuda a resolver tus dudas y aprender a usar el portal.', textoBoton: 'Empezar ahora', enlace: '/home', imagenArchivoId: null, botonX: 0, botonY: 100, imagenX: 0, imagenY: 0, imagenTam: 70, textoX: 0, textoY: 0, textoAncho: 100, fondoColor: '#c3d6fc', fondoIntensidad: 100, fondoAlcance: 100, fondoSuavidad: 100, fondoX: 100, fondoY: 50, desde: '2026-03-01', hasta: null, activo: true, orden: 1, estado: 'publicado' }]
  else if (url.includes('/resenas/estado')) data = { abierta: true, modo: 'auto', periodo: 'IV Bimestre', abreEn: '2026-12-06', cierraEn: '2026-12-20', pendientes: null }
  else if (url.includes('/resenas/docentes/')) data = [
    { id: 'resena-1', curso: 'Álgebra y Funciones', aula: '3.º de secundaria A', fecha: '2026-12-09', puntajes: { dominio: 10, claridad: 9, metodologia: 9, trato: 10, organizacion: 9, evaluacion: 9, general: 10 }, promedio: 9.4, fortalezas: 'Explica con claridad y nos ayuda a resolver dudas.', mejoras: 'Más ejercicios de práctica.', comentario: 'Las clases son dinámicas y fáciles de seguir.' },
    { id: 'resena-2', curso: 'Álgebra y Funciones', aula: '3.º de secundaria B', fecha: '2026-12-08', puntajes: { dominio: 9, claridad: 9, metodologia: 9, trato: 10, organizacion: 9, evaluacion: 9, general: 9 }, promedio: 9.1, fortalezas: 'Siempre responde nuestras preguntas.', mejoras: null, comentario: 'Me gusta la manera de explicar los temas.' },
  ]
  else if (url.includes('/resenas/docentes')) data = [{ docenteId: 'docente-1', docente: 'Lucía Ramírez Vega', especialidad: 'Matemática', avatarUrl: null, cursos: ['Álgebra y Funciones'], resenas: 24, alumnos: 28, satisfaccion: 92, promedios: { dominio: 9.4, claridad: 9.2, metodologia: 9.0, trato: 9.6, organizacion: 8.8, evaluacion: 9.1, general: 9.3 } }]
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
}
const view = new URLSearchParams(location.search).get('vista') ?? 'inicio'
const rutas = { inicio: '/home', aulas: '/aulas', cursos: '/cursos', cuentas: '/cuentas', libretas: '/notas', asistencia: '/asistencia', resenas: '/resenas', pagos: '/pagos', reportes: '/reportes', anuncios: '/anuncios', mensajeria: '/mensajeria', configuracion: '/configuracion' }
const paginas = {
  inicio: () => import('../../colegios/apps/portal-admin/src/pages/dashboard/HomePage'),
  aulas: () => import('../../colegios/apps/portal-admin/src/pages/aulas/AulasPage'),
  cursos: () => import('../../colegios/apps/portal-admin/src/pages/cursos/CursosPage'),
  cuentas: () => import('../../colegios/apps/portal-admin/src/pages/cuentas/CuentasPage'),
  libretas: () => import('../../colegios/apps/portal-admin/src/pages/notas/NotasPage'),
  asistencia: () => import('../../colegios/apps/portal-admin/src/pages/asistencia/AsistenciaPage'),
  resenas: () => import('../../colegios/apps/portal-admin/src/pages/resenas/ResenasPage'),
  pagos: () => import('../../colegios/apps/portal-admin/src/pages/pagos/PagosPage'),
  reportes: () => import('../../colegios/apps/portal-admin/src/pages/reportes/ReportesPage'),
  anuncios: () => import('../../colegios/apps/portal-admin/src/pages/anuncios/AnunciosPage'),
  mensajeria: () => import('../../colegios/apps/portal-admin/src/pages/mensajeria/MensajeriaPage'),
  configuracion: () => import('../../colegios/apps/portal-admin/src/pages/configuracion/ConfiguracionPage'),
}
const Pagina = React.lazy(paginas[view] ?? paginas.inicio)
document.documentElement.classList.remove('dark')
createRoot(document.getElementById('root')!).render(
  <ContextoSesion value={{ usuario, actor, comprobando: false, puede: () => true, salir: async () => {} } as never}>
    <ContextoInstitucion value={{ datos: institucion, logo: null, logoOscuro: null, cargando: false, refrescando: false, bajandoLogo: false, bajandoLogoOscuro: false, recargar() {}, aplicar() {} } as never}>
      <MemoryRouter initialEntries={[rutas[view] ?? '/home']}><Suspense fallback={null}><Pagina /></Suspense></MemoryRouter>
    </ContextoInstitucion>
  </ContextoSesion>,
)
