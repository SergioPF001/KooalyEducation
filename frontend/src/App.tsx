import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import HomePage from './pages/dashboard/HomePage'
import CursoMaterialesPage from './pages/classes/CursoMaterialesPage.tsx'
import HorarioPage from './pages/schedule/HorarioPage.tsx'
import PensionesPage from './pages/payments/PensionesPage'
import MensajeriaPage from './pages/messages/MensajeriaPage'
import NotasPage from './pages/grades/NotasPage'
import TareasPage from './pages/tasks/TareasPage'
import PerfilPage from './pages/profile/PerfilPage'
import './index.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/clases/:courseId/materiales" element={<CursoMaterialesPage />} />
        <Route path="/horario" element={<HorarioPage />} />
        <Route path="/pagos" element={<PensionesPage />} />
        <Route path="/mensajes" element={<MensajeriaPage />} />
        <Route path="/notas" element={<NotasPage />} />
        <Route path="/tareas" element={<TareasPage />} />
        <Route path="/perfil" element={<PerfilPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
