import { useLayoutEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { ReporteAlumnoEsqueleto } from '../../components/esqueletos/Pagina'
import FichaAlumno from '../../components/reportes/FichaAlumno'
import PanelPagosAlumno, { type Pestana } from '../../components/reportes/PanelPagosAlumno'
import { type EstadoCuota } from '../../data/reportes'
import { EstadoCarga } from '@kooaly/api'
import { useReportePagos } from '../../datos'

/** Pestañas que se pueden pedir por la URL, p. ej. `?vista=comprobantes`. */
const VISTAS: Pestana[] = ['resumen', 'historial', 'comprobantes']
const ESTADOS: EstadoCuota[] = ['Pagado', 'Pendiente', 'Próximo']

/* ────────────────────────────────────────────────────────────
   Reporte de pagos de un alumno: su ficha a la izquierda y el
   estado de cuenta, el historial y los comprobantes al costado.

   La ficha manda el alto: se mide y el panel de la derecha lo
   copia, así cambiar de pestaña no estira ni encoge la página.
   ──────────────────────────────────────────────────────────── */

export default function ReporteAlumnoPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { alumnos, cargando, error, recargar } = useReportePagos()
  const alumno = alumnos.find(a => a.id === id)

  // Quien enlaza el reporte puede pedir con qué pestaña abrirlo: desde
  // Comprobantes de Pagos se llega directo a los comprobantes.
  const pedida = params.get('vista') as Pestana | null
  const vista = pedida && VISTAS.includes(pedida) ? pedida : 'resumen'

  const pedido = params.get('estado') as EstadoCuota | null
  const estado = pedido && ESTADOS.includes(pedido) ? pedido : 'todos'

  const [caja, setCaja] = useState<HTMLDivElement | null>(null)
  const [alto, setAlto] = useState(0)

  // La ficha no depende del alto del panel, así que medirla no realimenta.
  useLayoutEffect(() => {
    if (!caja) return
    const medir = () => setAlto(caja.offsetHeight)
    medir()
    const observer = new ResizeObserver(medir)
    observer.observe(caja)
    return () => observer.disconnect()
  }, [caja])

  /* Mientras carga no se decide: redirigir antes de tener respuesta sacaría
     del reporte a quien abrió un enlace correcto. */
  if (cargando && !alumno) return <ReporteAlumnoEsqueleto />

  if (!alumno && error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="el reporte" />
      </div>
    )
  }

  if (!alumno) {
    return (
      <AppShell title="Tesorería / Reportes">
        <div className="flex flex-col items-start gap-3">
          <h1 className="text-[22px] font-bold leading-7 text-on-surface">Alumno no encontrado</h1>
          <p className="text-sm font-medium text-on-surface-variant">
            El reporte que buscás ya no está disponible.
          </p>
          <VolverALista />
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell title={`Tesorería / Reportes / ${alumno.nombre}`}>
      <div className="flex flex-col gap-4">
        {/* Encabezado: la vuelta queda junto a la identidad, como en aulas y cursos. */}
        <header className="flex min-w-0 items-start gap-3">
          <VolverALista />

          <div className="min-w-0">
            {/* Sin `truncate`: recorta con overflow oculto y, a 36px, la caja de
                línea se come las colas de las «g». El nombre parte de línea. */}
            <h1 className="break-words text-[36px] font-bold leading-[1.15] text-on-surface">
              {alumno.nombre}
            </h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Reporte de pagos desde {alumno.desde}: {alumno.aula} · {alumno.nivel}
            </p>
          </div>
        </header>

        <div className="h-px bg-outline-variant" />

        {/* Ficha y estado de cuenta */}
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[280px_1fr]">
          <div ref={setCaja}>
            <FichaAlumno alumno={alumno} />
          </div>
          {/* La clave remonta el panel al llegar con otra vista pedida */}
          <PanelPagosAlumno
            key={`${alumno.id}-${vista}-${estado}`}
            alumno={alumno}
            alto={alto}
            vista={vista}
            estado={estado}
          />
        </div>
      </div>
    </AppShell>
  )
}

/** Vuelta al listado; se repite en el estado vacío. */
function VolverALista() {
  return (
    <Link
      to="/reportes"
      aria-label="Volver a Reportes"
      className="mt-1 shrink-0 text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
    >
      <ArrowLeft size={20} strokeWidth={1.75} />
    </Link>
  )
}
