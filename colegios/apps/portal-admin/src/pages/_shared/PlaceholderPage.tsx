import type { LucideIcon } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'

interface Props {
  title: string
  icon: LucideIcon
  description?: string
}

export default function PlaceholderPage({ title, icon: Icon, description }: Props) {
  return (
    <AppShell title={title}>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-container">
          <Icon size={32} strokeWidth={1.5} className="text-on-surface-variant" />
        </div>
        <div>
          <h2 className="text-[36px] font-bold leading-9 text-on-surface">{title}</h2>
          <p className="mt-3 max-w-md text-base font-medium leading-6 text-on-surface-variant">
            {description ?? 'Este módulo está en desarrollo. Pronto estará disponible.'}
          </p>
        </div>
      </div>
    </AppShell>
  )
}
