import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { ExigeSesion, LimiteRuta, PantallaAcceso, PantallaRecuperar, Portal, baseDelEnrutador } from '@kooaly/api'
import HomePage from './pages/dashboard/HomePage'
import { PaginaAdminEsqueleto } from './components/esqueletos/Carga'
import { GuardaModulos } from './components/layout/GuardaModulos'
import './index.css'

/* Cada pantalla es su propio paquete: el portal descarga solo la que se
   visita, no las decenas que nunca abrirá esa sesión. El inicio va aparte
   porque es donde se aterriza. */
const AulasPage = lazy(() => import('./pages/aulas/AulasPage'))
const CreateAulaPage = lazy(() => import('./pages/aulas/CreateAulaPage'))
const AulaConfigPage = lazy(() => import('./pages/aulas/AulaConfigPage'))
const MatricularAlumnosPage = lazy(() => import('./pages/aulas/MatricularAlumnosPage'))
const CursosPage = lazy(() => import('./pages/cursos/CursosPage'))
const CreateCursoPage = lazy(() => import('./pages/cursos/CreateCursoPage'))
const CursoConfigPage = lazy(() => import('./pages/cursos/CursoConfigPage'))
const CuentasPage = lazy(() => import('./pages/cuentas/CuentasPage'))
const CreateCuentaPage = lazy(() => import('./pages/cuentas/CreateCuentaPage'))
const NotasPage = lazy(() => import('./pages/notas/NotasPage'))
const AsistenciaPage = lazy(() => import('./pages/asistencia/AsistenciaPage'))
const PagosPage = lazy(() => import('./pages/pagos/PagosPage'))
const RegistrarPagoPage = lazy(() => import('./pages/pagos/RegistrarPagoPage'))
const MensajeriaPage = lazy(() => import('./pages/mensajeria/MensajeriaPage'))
const ChatCuentaPage = lazy(() => import('./pages/mensajeria/ChatCuentaPage'))
const ReportesPage = lazy(() => import('./pages/reportes/ReportesPage'))
const ReporteAlumnoPage = lazy(() => import('./pages/reportes/ReporteAlumnoPage'))
const MisCursosPage = lazy(() => import('./pages/mis-cursos/MisCursosPage'))
const PerfilPage = lazy(() => import('./pages/perfil/PerfilPage'))
const ConfiguracionPage = lazy(() => import('./pages/configuracion/ConfiguracionPage'))
const AnunciosPage = lazy(() => import('./pages/anuncios/AnunciosPage'))
const ResenasPage = lazy(() => import('./pages/resenas/ResenasPage'))
const PlanPage = lazy(() => import('./pages/plan/PlanPage'))
const FacturacionPage = lazy(() => import('./pages/facturacion/FacturacionPage'))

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
                {/* Una cuenta con módulos delegados solo entra a los suyos */}
                <GuardaModulos>
                  {/* Cada página monta su propio rail, así que el aviso
                      ocupa la pantalla; se rearma al cambiar de dirección. */}
                  <LimiteRuta variante="pantalla">
                    <Suspense fallback={<PaginaAdminEsqueleto />}>
                      <Outlet />
                    </Suspense>
                  </LimiteRuta>
                </GuardaModulos>
              </ExigeSesion>
            }
          >
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<HomePage />} />

            {/* Gestión */}
            <Route path="/aulas" element={<AulasPage />} />
            <Route path="/aulas/nueva" element={<CreateAulaPage />} />
            <Route path="/aulas/:id" element={<AulaConfigPage />} />
            <Route path="/aulas/:id/matricular" element={<MatricularAlumnosPage />} />
            <Route path="/cursos" element={<CursosPage />} />
            <Route path="/cursos/nueva" element={<CreateCursoPage />} />
            <Route path="/cursos/:codigo" element={<CursoConfigPage />} />

            {/* Usuarios: viven en Cuentas, cada rol en su pestaña. Estas
                direcciones mostraban «módulo en desarrollo» y el menú móvil
                llevaba a ellas; ahora abren Cuentas en el rol que nombran. */}
            <Route path="/alumnos" element={<Navigate to="/cuentas?vista=alumnos" replace />} />
            <Route path="/profesores" element={<Navigate to="/cuentas?vista=docentes" replace />} />
            <Route path="/padres" element={<Navigate to="/cuentas?vista=padres" replace />} />

            {/* Control Académico */}
            <Route path="/cuentas" element={<CuentasPage />} />
            <Route path="/cuentas/nueva" element={<CreateCuentaPage />} />
            <Route path="/cuentas/:id" element={<CreateCuentaPage />} />
            <Route path="/notas" element={<NotasPage />} />
            <Route path="/asistencia" element={<AsistenciaPage />} />

            {/* Tesorería */}
            <Route path="/pagos" element={<PagosPage />} />
            <Route path="/pagos/registrar" element={<RegistrarPagoPage />} />
            <Route path="/reportes" element={<ReportesPage />} />
            <Route path="/reportes/:id" element={<ReporteAlumnoPage />} />

            {/* Comunicación */}
            <Route path="/anuncios" element={<AnunciosPage />} />
            <Route path="/resenas" element={<ResenasPage />} />
            <Route path="/mensajeria" element={<MensajeriaPage />} />
            <Route path="/mensajeria/:id" element={<ChatCuentaPage />} />

            <Route path="/mis-cursos" element={<MisCursosPage />} />
            <Route path="/perfil" element={<PerfilPage />} />
            <Route path="/configuracion" element={<ConfiguracionPage />} />
            <Route path="/facturacion" element={<FacturacionPage />} />
            <Route path="/plan" element={<PlanPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Portal>
  )
}

export default App
