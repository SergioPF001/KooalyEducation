import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { ExigeSesion, LimiteRuta, PantallaAcceso, PantallaRecuperar, Portal, baseDelEnrutador } from '@kooaly/api'
import HomePage from './pages/dashboard/HomePage'
import './index.css'

/* Cada pantalla es su propio paquete: el portal descarga solo la que se
   visita, no las decenas que nunca abrirá esa sesión. El inicio va aparte
   porque es donde se aterriza. */
const CursoMaterialPage = lazy(() => import('./pages/clases/CursoMaterialPage'))
const TareaRevisionPage = lazy(() => import('./pages/clases/TareaRevisionPage'))
const EvaluacionRevisionPage = lazy(() => import('./pages/clases/EvaluacionRevisionPage'))
const ForoPage = lazy(() => import('./pages/forum/ForoPage'))
const PostPage = lazy(() => import('./pages/forum/PostPage'))
const CalificacionesPage = lazy(() => import('./pages/calificaciones/CalificacionesPage'))
const ComentariosTutoriaPage = lazy(
  () => import('./pages/calificaciones/ComentariosTutoriaPage')
)
const HorarioPage = lazy(() => import('./pages/schedule/HorarioPage'))
const MensajeriaPage = lazy(() => import('./pages/messages/MensajeriaPage'))
const PerfilPage = lazy(() => import('./pages/perfil/PerfilPage'))
const TareasPage = lazy(() => import('./pages/tareas/TareasPage'))
const TareasCursoPage = lazy(() => import('./pages/tareas/TareasCursoPage'))

/**
 * El acceso es una ruta como las demás y el resto cuelga de una ruta sin
 * dirección propia que exige sesión: así `/login` se puede enlazar y recargar,
 * y ninguna pantalla se monta sin sesión.
 */
function App() {
  return (
    <Portal>
      <BrowserRouter basename={baseDelEnrutador()}>
        <Routes>
          <Route path="/login" element={<PantallaAcceso />} />
          <Route path="/recuperar" element={<PantallaRecuperar />} />

          <Route
            element={
              <ExigeSesion>
                {/* Cada página monta su propio rail, así que el aviso ocupa la
                    pantalla; se rearma al cambiar de dirección. */}
                <LimiteRuta variante="pantalla">
                  <Suspense fallback={null}>
                    <Outlet />
                  </Suspense>
                </LimiteRuta>
              </ExigeSesion>
            }
          >
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/clases/:cursoId/material" element={<CursoMaterialPage />} />
            <Route path="/clases/:cursoId/tarea/:tareaId" element={<TareaRevisionPage />} />
            <Route
              path="/clases/:cursoId/evaluacion/:evaluacionId"
              element={<EvaluacionRevisionPage />}
            />
            {/* El foro es del aula, no del curso: la dirección vieja lleva al real. */}
            <Route path="/clases/:cursoId/foro" element={<Navigate to="/foro" replace />} />
            <Route path="/foro" element={<ForoPage />} />
            <Route path="/foro/:postId" element={<PostPage />} />
            <Route path="/calificaciones" element={<CalificacionesPage />} />
            <Route path="/calificaciones/tutoria" element={<ComentariosTutoriaPage />} />
            <Route path="/tareas" element={<TareasPage />} />
            <Route path="/tareas/:cursoId" element={<TareasCursoPage />} />
            <Route path="/horario" element={<HorarioPage />} />
            <Route path="/mensajes" element={<MensajeriaPage />} />
            <Route path="/perfil" element={<PerfilPage />} />

            {/* Cualquier dirección que ya no exista cae en el inicio, en vez
                de dejar la pantalla en blanco. */}
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Portal>
  )
}

export default App
