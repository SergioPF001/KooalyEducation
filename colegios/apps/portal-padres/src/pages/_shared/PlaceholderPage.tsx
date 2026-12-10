import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import Glifo from '../../components/ui/Glifo'

interface Props {
  title: string
  /** Nombre del icono, en la nomenclatura de Material Symbols. */
  icon: string
  description?: string
}

export default function PlaceholderPage({ title, icon, description }: Props) {
  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="mx-auto flex w-full max-w-[840px] flex-col items-center justify-center px-6 py-24 sm:px-7">
            <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-xl border border-dashed border-outline-variant px-6 py-16 text-center">
              <Glifo
                nombre={icon}
                size={28}
                strokeWidth={1.5}
                className="text-on-surface-variant"
              />
              <h1 className="text-[15px] font-semibold text-on-surface">{title}</h1>
              <p className="text-sm font-medium text-on-surface-variant">
                {description ?? 'Esta sección está en desarrollo. Pronto estará disponible.'}
              </p>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
