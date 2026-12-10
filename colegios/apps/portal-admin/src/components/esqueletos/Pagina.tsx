import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'
import AppShell from '../layout/AppShell'

/**
 * Pantallas completas en gris, para las páginas de detalle que no pueden
 * pintar nada hasta tener su dato: el reporte de un alumno, la matrícula de
 * un aula.
 *
 * Antes esas páginas mostraban un spinner centrado en una pantalla en blanco,
 * sin rail ni barra superior, y al llegar los datos se cambiaba una pantalla
 * entera por otra. Con el esqueleto dentro de `AppShell` el marco ya está
 * puesto desde el primer momento —el rail, el breadcrumb, el lienzo— y lo
 * único que entra después es el contenido.
 */

/**
 * El reporte de pagos de un alumno: su ficha a la izquierda y el panel de
 * pagos a la derecha.
 */
export function ReporteAlumnoEsqueleto() {
  return (
    <AppShell title="Tesorería / Reportes">
      <ZonaEsqueleto que="el reporte" className="flex flex-col gap-4">
        {/* Volver + título */}
        <Esqueleto className="h-3 w-24" />

        <div className="flex flex-col gap-[18px] lg:flex-row lg:items-start">
          {/* Ficha del alumno */}
          <aside className="w-full shrink-0 rounded-[14px] bg-surface p-[18px] lg:w-[320px]">
            <div className="flex flex-col items-center gap-3 pb-4">
              <Esqueleto className="h-16 w-16 rounded-full" />
              <Esqueleto className="h-4 w-40" />
              <Esqueleto className="h-2.5 w-28" />
            </div>

            {/* Los datos de la cuenta y los del apoderado, en filas */}
            <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
              {['w-32', 'w-40', 'w-24', 'w-36', 'w-44', 'w-28', 'w-36', 'w-32', 'w-40'].map(
                (ancho, i) => (
                  <span key={i} className="flex items-center gap-2.5">
                    <Esqueleto className="h-4 w-4 rounded" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <Esqueleto className="h-2.5 w-20" />
                      <Esqueleto className={`h-3 ${ancho}`} />
                    </span>
                  </span>
                )
              )}
            </div>
          </aside>

          {/* Panel de pagos */}
          <div className="min-w-0 flex-1 rounded-[14px] bg-surface p-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <Esqueleto className="h-4 w-36" />
              <Esqueleto className="h-[34px] w-28 rounded-[7px]" />
            </div>

            {/* Los totales del alumno */}
            <div className="grid gap-3 pb-4 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="rounded-[12px] border border-outline-variant p-3.5">
                  <Esqueleto className="h-2.5 w-24" />
                  <Esqueleto className="mt-2.5 h-6 w-28" />
                </div>
              ))}
            </div>

            {/* El historial de cargos */}
            <div className="flex flex-col gap-2 border-t border-outline-variant pt-4">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <Esqueleto className="h-9 w-9 rounded-[10px]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Esqueleto className="h-3 w-[45%]" />
                    <Esqueleto className="h-2.5 w-[30%]" />
                  </span>
                  <Esqueleto className="h-[22px] w-20 rounded-full" />
                  <Esqueleto className="h-3 w-16" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </ZonaEsqueleto>
    </AppShell>
  )
}

/**
 * La matrícula de un aula: el encabezado con el nombre del aula y, debajo, la
 * cuadrícula de alumnos candidatos.
 */
export function MatricularEsqueleto() {
  return (
    <AppShell title="Control Académico / Aulas">
      <ZonaEsqueleto que="el aula" className="flex flex-col gap-4">
        {/* Encabezado: título, bajada y la barra de acciones */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3 lg:max-w-xl">
            <Esqueleto className="h-9 w-72" />
            <Esqueleto className="h-4 w-full" />
            <Esqueleto className="h-4 w-3/5" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Esqueleto className="h-[34px] w-[200px] rounded-[7px]" />
            <Esqueleto className="h-[34px] w-32 rounded-[7px]" />
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        {/* Los alumnos que se pueden matricular */}
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]">
          {Array.from({ length: 12 }, (_, i) => (
            <article
              key={i}
              className="flex h-[184px] flex-col rounded-xl p-3 bg-surface shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <Esqueleto className="h-4 w-4 rounded" />
                <Esqueleto className="h-6 w-6 rounded-[7px]" />
              </div>

              <div className="flex flex-col items-center pb-1 pt-2">
                <Esqueleto className="h-14 w-14 rounded-full" />
                <Esqueleto className="mt-3 h-3 w-28" />
                <Esqueleto className="mt-1.5 h-2.5 w-20" />
              </div>

              <div className="mt-auto">
                <Esqueleto className="h-8 w-full rounded-[7px]" />
              </div>
            </article>
          ))}
        </div>
      </ZonaEsqueleto>
    </AppShell>
  )
}
