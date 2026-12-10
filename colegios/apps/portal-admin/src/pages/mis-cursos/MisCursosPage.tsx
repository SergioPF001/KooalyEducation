import { useState } from 'react'
import { FileText, ChevronDown } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'

type TabKey = 'cursos' | 'workshops' | 'diplomaturas'
type FilterKey = 'cursando' | 'finalizado'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'cursos', label: 'Cursos' },
  { key: 'workshops', label: 'Workshops' },
  { key: 'diplomaturas', label: 'Diplomaturas' },
]

const filters: { key: FilterKey; label: string }[] = [
  { key: 'cursando', label: 'Cursando' },
  { key: 'finalizado', label: 'Finalizado' },
]

export default function MisCursosPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('cursos')
  const [activeFilter, setActiveFilter] = useState<FilterKey>('cursando')

  return (
    <AppShell title="Mis cursos" bare>
      <div className="flex flex-1 flex-col px-6 pt-6">
        {/* Pestañas */}
        <div className="flex gap-8 border-b border-outline-variant">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors ${
                activeTab === key
                  ? 'border-on-surface font-semibold text-on-surface'
                  : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Filtros y orden */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {filters.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFilter(key)}
                className={`rounded-[7px] px-4 py-2 text-xs font-semibold transition-colors ${
                  activeFilter === key
                    ? 'bg-primary-container text-primary ring-1 ring-inset ring-primary'
                    : 'bg-surface text-on-surface-variant ring-1 ring-inset ring-outline-variant hover:bg-surface-container'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button type="button" className={BOTON_SECUNDARIO}>
            <span className="text-on-surface-variant">Ordenar por:</span>
            <span className="text-on-surface">Próxima clase</span>
            <ChevronDown size={16} strokeWidth={1.75} className="text-on-surface-variant" />
          </button>
        </div>

        {/* Estado vacío */}
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-container">
            <FileText size={32} strokeWidth={1.5} className="text-on-surface-variant" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-on-surface">No tenés cursos en vivo</h2>
            <p className="max-w-md text-base leading-relaxed text-on-surface-variant">
              Comenzá tu camino de aprendizaje inscribiéndote en
              <br className="hidden sm:block" /> un curso en vivo.
            </p>
          </div>
          <button
            type="button"
            className="rounded-[7px] bg-primary px-6 py-2 text-sm font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
          >
            Explorar catálogo
          </button>
        </div>
      </div>
    </AppShell>
  )
}
