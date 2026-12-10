import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import PillOpciones from '../../components/ui/PillOpciones'
import { Paginacion } from '../../components/ui/explorador'
import TablaReportes from '../../components/reportes/TablaReportes'
import { FILTROS, porFiltro, type FiltroReporte } from '../../data/reportes'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'
import BotonExportar from '../../components/exportar/BotonExportar'
import { informeListaReportes } from '../../components/exportar/informes'
import { TablaReportesEsqueleto } from '../../components/esqueletos/Tablas'
import { Esqueleto, EstadoCarga, TITULO_PAGINA } from '@kooaly/api'
import { useReportePagos } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Reportes: la lista de alumnos desde la que se abre el reporte
   de pagos de cada uno. El filtro de la píldora y el buscador
   recortan la misma lista.

   Las dos formas de recorrerla conviven, igual que en Cuentas:
   saltar de página, o estirar la que se está viendo con
   «Cargar más» sin moverse de ella.
   ──────────────────────────────────────────────────────────── */

/** Filas por página; también es el salto de «Cargar más». */
const POR_PAGINA = 9

export default function ReportesPage() {
  const [filtro, setFiltro] = useState<FiltroReporte>('todos')
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  /** Filas añadidas con «Cargar más» sobre el tamaño de página. */
  const [extra, setExtra] = useState(0)
  const navigate = useNavigate()

  const { alumnos: todos, cargando, error, recargar } = useReportePagos()

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    const lista = porFiltro(todos, filtro)
    if (!texto) return lista
    return lista.filter(
      a =>
        a.nombre.toLowerCase().includes(texto) ||
        a.email.toLowerCase().includes(texto) ||
        a.aula.toLowerCase().includes(texto)
    )
  }, [todos, filtro, busqueda])

  const totalPaginas = Math.max(Math.ceil(filtrados.length / POR_PAGINA), 1)
  // Al recortar la lista, la página en curso puede quedar fuera de rango.
  const actual = Math.min(pagina, totalPaginas)
  const inicio = (actual - 1) * POR_PAGINA
  const fin = Math.min(filtrados.length, inicio + POR_PAGINA + extra)
  const visibles = filtrados.slice(inicio, fin)
  const hayMas = fin < filtrados.length

  /** Cambiar de filtro o de búsqueda devuelve la lista al principio. */
  function reiniciar<T>(set: (valor: T) => void) {
    return (valor: T) => {
      set(valor)
      setPagina(1)
      setExtra(0)
    }
  }

  return (
    <AppShell title="Tesorería / Reportes">
      {/* En la primera carga avisa el esqueleto de la tabla. */}
      <EstadoCarga
        cargando={cargando && todos.length > 0}
        error={error}
        recargar={recargar}
        que="el reporte de pagos"
      />
      <div className="flex flex-col gap-4">
        {/* Encabezado: título, bajada y —debajo— el filtro de la lista */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="min-w-0 lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Reportes</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Buscá a un alumno para abrir su reporte de pagos: todo lo que abonó desde que se
              incorporó a la institución.
            </p>

            <div className="mt-4">
              <PillOpciones
                etiqueta="Filtro de alumnos"
                opciones={FILTROS}
                valor={filtro}
                onCambio={reiniciar(setFiltro)}
              />
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                value={busqueda}
                onChange={e => reiniciar(setBusqueda)(e.target.value)}
                placeholder="Buscar alumno"
                aria-label="Buscar alumno"
                className="h-[34px] w-[200px] rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </div>

            {/* Lo que se está viendo: el filtro y la búsqueda aplicados, sin
                recortar por página. */}
            <BotonExportar
              primario
              informe={informeListaReportes(
                filtrados,
                [FILTROS.find(f => f.id === filtro)?.label ?? 'Todos', busqueda.trim() && `«${busqueda.trim()}»`]
                  .filter(Boolean)
                  .join(' · ')
              )}
            />
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        {/* Recuento de lo que se está viendo. Contando sobre una lista que
            aún no llegó diría «0 alumnos», que se lee como un colegio sin
            matriculados. */}
        {cargando && todos.length === 0 ? (
          <Esqueleto className="h-3 w-24" />
        ) : (
          <p className="text-[11px] font-medium text-on-surface-variant">
            {filtrados.length.toLocaleString('en-US')} alumnos
            {filtro !== 'todos' && ` · ${FILTROS.find(f => f.id === filtro)?.label}`}
          </p>
        )}

        {cargando && todos.length === 0 ? (
          <TablaReportesEsqueleto />
        ) : (
          <TablaReportes
            alumnos={visibles}
            onElegir={alumno => navigate(`/reportes/${alumno.id}`)}
          />
        )}

        {/* Pie: paginación a la izquierda, «Cargar más» al centro y el recuento
            a la derecha, con el mismo reparto que Cuentas. */}
        {filtrados.length > 0 && (
          <div className="grid items-center gap-2 pb-2 sm:grid-cols-[1fr_auto_1fr]">
            <div className="justify-self-start">
              {totalPaginas > 1 && (
                <Paginacion
                  pagina={actual}
                  total={totalPaginas}
                  className=""
                  onCambio={p => {
                    setPagina(p)
                    setExtra(0)
                  }}
                />
              )}
            </div>

            <div className="sm:col-start-2 sm:justify-self-center">
              {hayMas && (
                <button
                  type="button"
                  onClick={() => setExtra(e => e + POR_PAGINA)}
                  className={BOTON_SECUNDARIO}
                >
                  Cargar más
                </button>
              )}
            </div>

            <p className="text-[11px] font-medium tabular-nums text-on-surface-variant sm:col-start-3 sm:justify-self-end">
              Mostrando {inicio + 1}–{fin} de {filtrados.length}
            </p>
          </div>
        )}
      </div>
    </AppShell>
  )
}
