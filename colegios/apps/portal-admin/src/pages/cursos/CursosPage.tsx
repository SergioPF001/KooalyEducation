import AppShell from '../../components/layout/AppShell'
import CursosExplorer from '../../components/cursos/CursosExplorer'
import { TITULO_PAGINA } from '@kooaly/api'

export default function CursosPage() {
  return (
    <AppShell title="Cursos" bare>
      {/* Columna a pantalla completa: el explorador se estira hasta el pie */}
      <div className="flex w-full flex-1 flex-col gap-[18px] p-6">
        {/* Encabezado */}
        <header className="lg:max-w-xl">
          <h1 className={TITULO_PAGINA}>Cursos</h1>
          <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
            Toda la oferta académica del ciclo lectivo, con su docente, nivel y avance. Filtrá
            por categoría o buscá por nombre para encontrar un curso.
          </p>
        </header>

        {/* Tres filas completas por página: al llenarse, pasa a la siguiente */}
        <CursosExplorer paginado filas={3} />
      </div>
    </AppShell>
  )
}
