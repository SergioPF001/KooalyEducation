import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSesion } from './lib/sesion'
import type { Rol } from './lib/tipos'
import { Cargando } from './components/ui'
import Shell from './components/Shell'
import { Ingresar, Olvide, Registro, Restablecer } from './pages/acceso/Acceso'
import Inicio from './pages/cliente/Inicio'
import SolicitudPagina from './pages/cliente/Solicitud'
import SuscripcionPagina from './pages/cliente/Suscripcion'
import { TicketDetalle, Tickets } from './pages/soporte/Soporte'
import Cuenta from './pages/Cuenta'
import Resumen from './pages/equipo/Resumen'
import { SolicitudEquipo, Solicitudes } from './pages/equipo/Solicitudes'
import { SuscripcionEquipo, Suscripciones } from './pages/equipo/Suscripciones'
import { Clientes, Miembros, Recordatorios } from './pages/equipo/Ajustes'
import FormasPago from './pages/equipo/FormasPago'
import Checkout from './pages/Checkout'
import { Facturacion, FacturasEquipo } from './pages/Facturacion'

/** Sin sesión, al ingreso (y de vuelta a donde iba); con otro rol, a su inicio. */
function Exige({ roles, children }: { roles?: Rol[]; children: ReactNode }) {
  const { usuario, cargando } = useSesion()
  const { pathname, search } = useLocation()
  if (cargando) return <Cargando />
  if (!usuario) return <Navigate to={`/ingresar?volver=${encodeURIComponent(pathname + search)}`} replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={usuario.rol === 'cliente' ? '/' : '/equipo'} replace />
  return <>{children}</>
}

const EQUIPO: Rol[] = ['asesor', 'admin']

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/ingresar" element={<Ingresar />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/olvide" element={<Olvide />} />
        <Route path="/restablecer" element={<Restablecer />} />
        {/* Sin sesión a propósito: la cuenta se crea aquí mismo, con los datos de la compra. */}
        <Route path="/checkout" element={<Checkout />} />

        <Route element={<Exige><Shell /></Exige>}>
          <Route index element={<Exige roles={['cliente']}><Inicio /></Exige>} />
          <Route path="solicitudes/:id" element={<Exige roles={['cliente']}><SolicitudPagina /></Exige>} />
          <Route path="suscripciones/:id" element={<Exige roles={['cliente']}><SuscripcionPagina /></Exige>} />
          <Route path="facturacion" element={<Exige roles={['cliente']}><Facturacion /></Exige>} />
          <Route path="soporte" element={<Tickets />} />
          <Route path="soporte/:id" element={<TicketDetalle />} />
          <Route path="cuenta" element={<Cuenta />} />

          <Route path="equipo" element={<Exige roles={EQUIPO}><Resumen /></Exige>} />
          <Route path="equipo/solicitudes" element={<Exige roles={EQUIPO}><Solicitudes /></Exige>} />
          <Route path="equipo/solicitudes/:id" element={<Exige roles={EQUIPO}><SolicitudEquipo /></Exige>} />
          <Route path="equipo/suscripciones" element={<Exige roles={EQUIPO}><Suscripciones /></Exige>} />
          <Route path="equipo/suscripciones/:id" element={<Exige roles={EQUIPO}><SuscripcionEquipo /></Exige>} />
          <Route path="equipo/clientes" element={<Exige roles={EQUIPO}><Clientes /></Exige>} />
          <Route path="equipo/facturas" element={<Exige roles={EQUIPO}><FacturasEquipo /></Exige>} />
          <Route path="equipo/recordatorios" element={<Exige roles={EQUIPO}><Recordatorios /></Exige>} />
          <Route path="equipo/formas-pago" element={<Exige roles={['admin']}><FormasPago /></Exige>} />
          <Route path="equipo/miembros" element={<Exige roles={['admin']}><Miembros /></Exige>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
