import type { ReactNode } from 'react'
import Sidebar from './Sidebar'
import TopNavBar from './TopNavBar'
import MobileNav from './MobileNav'

type Props = {
  /** Nombre de la vista en la barra superior. */
  title: string
  children: ReactNode
  /** Desactiva el padding por defecto del contenido. */
  bare?: boolean
}

/**
 * Estructura común del panel: rail lateral + barra superior + contenido.
 * Centraliza el layout que antes se repetía en cada página.
 */
export default function AppShell({ title, children, bare = false }: Props) {
  return (
    /* El marco compartido separa el menú del panel que contiene la cabecera
       y las secciones. Las tarjetas conservan los tokens de cada pantalla. */
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopNavBar title={title} />

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {bare ? children : <div className="w-full p-6">{children}</div>}
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
