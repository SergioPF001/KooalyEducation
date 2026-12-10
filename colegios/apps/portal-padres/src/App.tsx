import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { ExigeSesion, LimiteRuta, PantallaAcceso, PantallaRecuperar, Portal, baseDelEnrutador } from '@kooaly/api'
import { ChildProvider } from './context/ChildContext'
import HomePage from './pages/dashboard/HomePage'
import './index.css'

/* Cada pantalla es su propio paquete: el portal descarga solo la que se
   visita, no las decenas que nunca abrirá esa sesión. El inicio va aparte
   porque es donde se aterriza. */
const NotasPage = lazy(() => import('./pages/grades/NotasPage'))
const TareaDetallePage = lazy(() => import('./pages/tasks/TareaDetallePage'))
const MensajesPage = lazy(() => import('./pages/messages/MensajesPage'))
const HorarioPage = lazy(() => import('./pages/schedule/HorarioPage'))
const PagosPage = lazy(() => import('./pages/payments/PagosPage'))
const PerfilPage = lazy(() => import('./pages/profile/PerfilPage'))
const CursoDetallePage = lazy(() => import('./pages/classes/CursoDetallePage'))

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

          {/* `ChildProvider` va dentro de la puerta y no fuera: pide los
              pupilos nada más montarse, y colgando del portal lo hacía antes
              de que hubiera sesión —un 401 en cada carga—. */}
          <Route
            element={
              <ExigeSesion>
                <ChildProvider>
                  {/* Cada página monta su propio rail, así que el aviso ocupa
                      la pantalla; se rearma al cambiar de dirección. */}
                  <LimiteRuta variante="pantalla">
                    <Suspense fallback={null}>
                      <Outlet />
                    </Suspense>
                  </LimiteRuta>
                </ChildProvider>
              </ExigeSesion>
            }
          >
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/clases/:asignacionId" element={<CursoDetallePage />} />
            <Route path="/notas" element={<NotasPage />} />
            <Route path="/tareas/detalle" element={<TareaDetallePage />} />
            <Route path="/horario" element={<HorarioPage />} />
            <Route path="/pagos" element={<PagosPage />} />
            <Route path="/mensajes" element={<MensajesPage />} />
            <Route path="/perfil" element={<PerfilPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Portal>
  )
}

export default App
