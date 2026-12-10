import AppShell from '../../components/layout/AppShell'
import AulasExplorer from '../../components/aulas/AulasExplorer'
import { TITULO_PAGINA } from '@kooaly/api'

export default function AulasPage() {
  return (
    <AppShell title="Catálogo / Aulas" bare>
      {/* Columna a pantalla completa: el explorador se estira hasta el pie */}
      <div className="flex w-full flex-1 flex-col gap-[18px] p-6">
        {/* Encabezado */}
        <header className="lg:max-w-xl">
          <h1 className={TITULO_PAGINA}>Aulas</h1>
          <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
            Todos los salones del ciclo lectivo, con su tutor, turno y ocupación. Filtrá por nivel
            o buscá por nombre para encontrar un aula.
          </p>
        </header>

        {/* Tres filas completas por página: al llenarse, pasa a la siguiente */}
        <AulasExplorer paginado filas={3} />
      </div>
    </AppShell>
  )
}
