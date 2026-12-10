import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, FileText, Layers, UserRound, Wallet } from 'lucide-react'
import { soles, type AlumnoReporte, type Cargo } from '../../data/reportes'

/* ────────────────────────────────────────────────────────────
   Columna derecha del alta de un pago: el resumen de lo que se
   está por registrar, que cambia con cada cuota que se marca.
   ──────────────────────────────────────────────────────────── */

export default function CobroResumen({
  alumno,
  elegidos,
  total,
  fechaTexto,
  medio,
  comprobante,
}: {
  alumno: AlumnoReporte | null
  elegidos: Cargo[]
  total: number
  fechaTexto: string
  medio: string
  comprobante: string
}) {
  const listo = Boolean(alumno) && elegidos.length > 0

  return (
    <div className="flex flex-col gap-4">
      {/* Importe */}
      <section className="rounded-[14px] bg-surface p-[18px]">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold text-on-surface-variant">Importe a registrar</p>

          <span
            className={`inline-flex h-[22px] shrink-0 items-center rounded-full px-2.5 text-[11px] font-medium ${
              listo
                ? 'bg-tertiary-container text-on-tertiary-container'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {listo ? 'Listo' : 'Sin cargos'}
          </span>
        </div>

        <p className="mt-1.5 text-[26px] font-bold leading-8 tabular-nums text-on-surface">
          {soles(total)}
        </p>

        <ul className="mt-4 space-y-2.5">
          <Dato icono={UserRound} valor={alumno ? alumno.nombre : 'Sin alumno elegido'} />
          <Dato
            icono={Layers}
            valor={`${elegidos.length} concepto${elegidos.length === 1 ? '' : 's'}`}
          />
          <Dato icono={CalendarDays} valor={fechaTexto} />
          <Dato icono={Wallet} valor={medio} />
          <Dato icono={FileText} valor={comprobante} />
        </ul>

        {/* Lo que entra en el recibo, tal como quedará */}
        {elegidos.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-outline-variant pt-3">
            {elegidos.map(cargo => (
              <li key={cargo.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[11px] font-medium text-on-surface-variant">
                  {cargo.concepto}
                </span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-on-surface">
                  {soles(cargo.monto)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {alumno && (
          <Link
            to={`/reportes/${alumno.id}`}
            className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-primary transition-colors hover:text-primary-hover"
          >
            Ver el reporte del alumno
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
        )}
      </section>

    </div>
  )
}

/** Fila del resumen: glifo gris y su dato. */
function Dato({ icono: Icono, valor }: { icono: typeof UserRound; valor: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <Icono size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
      <span className="min-w-0 truncate text-[11px] font-medium text-on-surface">{valor}</span>
    </li>
  )
}
