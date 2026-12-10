import { useEffect, type ReactNode } from 'react'
import { vigilarFallosGlobales } from './fallos'
import { LimiteErrores } from './LimiteErrores'
import { ProveedorSesion } from './ProveedorSesion'
import { ProveedorTiempoReal } from './tiempo-real'
import { sincronizarTemaEntrePestanas } from './tema'
import './portal-layout.css'

/**
 * Envoltura de cada portal: monta la sesión y deja pasar al enrutador.
 *
 * El formulario de acceso y la recuperación se sirven en la sede central.
 * Las rutas antiguas redirigen allí; ExigeSesion protege el resto del portal.
 *
 * El límite de errores va por fuera de todo, proveedores incluidos: es la
 * última red, la que evita la pestaña en blanco pase lo que pase debajo.
 */
export function Portal({ children }: { children: ReactNode }) {
  useEffect(() => vigilarFallosGlobales(), [])
  useEffect(() => sincronizarTemaEntrePestanas(), [])

  return (
    <LimiteErrores>
      <ProveedorSesion>
        <ProveedorTiempoReal>{children}</ProveedorTiempoReal>
      </ProveedorSesion>
    </LimiteErrores>
  )
}
