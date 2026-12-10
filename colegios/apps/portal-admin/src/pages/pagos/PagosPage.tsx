import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import GraficoPagos from '../../components/pagos/GraficoPagos'
import TarjetasTotales from '../../components/pagos/TarjetasTotales'
import PanelSecciones from '../../components/pagos/PanelSecciones'
import { BOTON_PRIMARIO } from '../../components/ui/boton'
import BotonExportar from '../../components/exportar/BotonExportar'
import { informeTesoreria } from '../../components/exportar/informes'
import { graficoRecaudacion } from '../../components/exportar/recaudacion'
import { useSeccionesTesoreria } from '../../components/pagos/secciones'
import { useInstitucion } from '../../institucion/contexto'
import { useRecaudacion } from '../../datos'
import { TITULO_PAGINA } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Pagos: el gráfico de la recaudación manda la página, los cuatro
   totales la resumen y, abajo, las opciones de tesorería con su
   detalle al costado. Desde acá también se registra un pago.
   ──────────────────────────────────────────────────────────── */

export default function PagosPage() {
  const { puntos } = useRecaudacion()
  const { secciones } = useSeccionesTesoreria()
  const { datos } = useInstitucion()

  return (
    <AppShell title="Tesorería / Pagos" bare>
      <div className="w-full space-y-[18px] p-6">
        {/* Encabezado: título y bajada, con las acciones a la derecha. */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="min-w-0 lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Pagos</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Resumen de la recaudación del colegio: cómo va el año, cuánto entró y qué queda
              por cobrar.
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            {/* El informe completo: tarjetas, gráfico, el mes a mes y las
                ocho listas del panel. */}
            <BotonExportar
              informe={async () => {
                const grafico = await graficoRecaudacion(puntos, datos?.nombre ?? 'Kooaly')
                return informeTesoreria(puntos, secciones, grafico.dataUrl)
              }}
            />

            <Link to="/pagos/registrar" className={BOTON_PRIMARIO}>
              <Plus size={14} strokeWidth={2} />
              Registrar pago
            </Link>
          </div>
        </div>

        <GraficoPagos />
        <TarjetasTotales />
        <PanelSecciones />
      </div>
    </AppShell>
  )
}
