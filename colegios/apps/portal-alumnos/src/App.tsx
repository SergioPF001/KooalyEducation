import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider, Navigate, Outlet } from 'react-router-dom'
import { ExigeSesion, FalloDeRuta, LimiteRuta, PantallaAcceso, PantallaRecuperar, Portal, baseDelEnrutador } from '@kooaly/api'
import HomePage from './pages/dashboard/HomePage'
import { ProveedorHorario } from './datos/ProveedorHorario'
import Sidebar from './components/layout/Sidebar'
import MobileNav from './components/layout/MobileNav'
import './index.css'
import BienvenidaAlumno from './components/bienvenida/BienvenidaAlumno'

/* Cada pantalla es su propio paquete: el portal descarga solo la que se
   visita, no las decenas que nunca abrirá esa sesión. El inicio va aparte
   porque es donde se aterriza. */
const CursoDetallePage = lazy(() => import('./pages/classes/CursoDetallePage.tsx'))
const QuizPage = lazy(() => import('./pages/classes/QuizPage.tsx'))
const CursoInicio = lazy(() => import('./pages/classes/curso/CursoInicio'))
const VisorLeccion = lazy(() => import('./pages/classes/curso/VisorLeccion'))
const VisorTarea = lazy(() => import('./pages/classes/curso/VisorTarea'))
const VisorEvaluacion = lazy(() => import('./pages/classes/curso/VisorEvaluacion'))
const VisorAnuncio = lazy(() => import('./pages/classes/curso/VisorAnuncio'))
const HorarioPage = lazy(() => import('./pages/schedule/HorarioPage.tsx'))
const ForoPage = lazy(() => import('./pages/forum/ForoPage'))
const PostPage = lazy(() => import('./pages/forum/PostPage'))
const MensajeriaPage = lazy(() => import('./pages/messages/MensajeriaPage'))
const NotasPage = lazy(() => import('./pages/grades/NotasPage'))
const TareasPage = lazy(() => import('./pages/tasks/TareasPage'))
const EvaluarDocentesPage = lazy(() => import('./pages/reviews/EvaluarDocentesPage'))
const PerfilPage = lazy(() => import('./pages/profile/PerfilPage'))

/**
 * El marco de todas las pantallas con sesión: el rail lateral y la barra
 * móvil. Viven aquí, en la ruta padre, y no dentro de cada página: así no se
 * desmontan al navegar. Antes cada pantalla montaba los suyos y el rail
 * volvía a pedir sus datos en cada cambio —el foro y la encuesta
 * desaparecían un instante y todo lo de abajo saltaba—.
 */
function Marco() {
  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />
      <div className="portal-content min-w-0 flex-1">
        {/* El límite va por fuera del `Suspense`: así también atrapa el
            paquete de una página que no se pudo descargar. */}
        <LimiteRuta>
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </LimiteRuta>
      </div>
      <MobileNav />
    </div>
  )
}

/**
 * El acceso es una ruta como las demás y el resto cuelga de una ruta sin
 * dirección propia que exige sesión. Así `/login` se puede enlazar y recargar,
 * y ninguna pantalla se monta sin sesión: `ExigeSesion` es su padre.
 */
const router = createBrowserRouter([
  {
    path: '/login',
    element: <PantallaAcceso />,
    errorElement: <FalloDeRuta />,
  },
  {
    path: '/recuperar',
    element: <PantallaRecuperar />,
    errorElement: <FalloDeRuta />,
  },
  {
    element: (
      <ExigeSesion>
        <BienvenidaAlumno>
        <ProveedorHorario>
          <Marco />
        </ProveedorHorario>
        </BienvenidaAlumno>
      </ExigeSesion>
    ),
    /* Lo que se rompa en el marco mismo (el rail, la sesión) lo atrapa el
       enrutador antes que el límite de `Portal`; sin esto pintaría su aviso
       genérico en inglés. */
    errorElement: <FalloDeRuta />,
    children: [
      { path: '/', element: <Navigate to="/home" replace /> },
      { path: '/home', element: <HomePage /> },
      /* El curso es su asignación y cada pieza suya, la suya: todo lo que se
         abre tiene una dirección con identificadores, y solo se pide al servidor
         lo que la dirección nombra. El marco (temario, avance) es la ruta padre y
         no se vuelve a montar al pasar de una pieza a otra. */
      {
        path: '/clases/:asignacionId',
        element: <CursoDetallePage />,
        children: [
          { index: true, element: <CursoInicio /> },
          /* Los enlaces anteriores terminaban en /materiales. */
          { path: 'materiales', element: <CursoInicio /> },
          { path: 'leccion/:leccionId', element: <VisorLeccion /> },
          { path: 'tarea/:actividadId', element: <VisorTarea /> },
          { path: 'evaluacion/:actividadId', element: <VisorEvaluacion /> },
          { path: 'anuncio/:anuncioId', element: <VisorAnuncio /> },
        ],
      },
      { path: '/clases/:asignacionId/quiz/:evaluacionId', element: <QuizPage /> },
      { path: '/foro', element: <ForoPage /> },
      { path: '/foro/:postId', element: <PostPage /> },
      { path: '/horario', element: <HorarioPage /> },
      { path: '/mensajes', element: <MensajeriaPage /> },
      { path: '/notas', element: <NotasPage /> },
      { path: '/tareas', element: <TareasPage /> },
      { path: '/evaluar-docentes', element: <EvaluarDocentesPage /> },
      { path: '/perfil', element: <PerfilPage /> },
    ],
  },
], { basename: baseDelEnrutador() })

function App() {
  return (
    <Portal>
      <RouterProvider router={router} />
    </Portal>
  )
}

export default App
