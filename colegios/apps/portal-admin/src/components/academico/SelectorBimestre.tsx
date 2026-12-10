import { useRotuloPeriodo, type Periodo } from '@kooaly/api'

/**
 * Los bimestres del año en una píldora: se elige en cuál se registran las
 * notas, y las de los demás no se tocan. El que está en curso lleva un punto.
 *
 * Los rótulos van en números romanos —«I», «II»…—, que es como los nombra la
 * boleta; el nombre completo queda en el título de cada botón.
 */
export default function SelectorBimestre({
  periodos,
  valor,
  enCurso,
  onCambio,
}: {
  periodos: Periodo[]
  valor: string | undefined
  /** El bimestre de hoy, para marcarlo. */
  enCurso: string | undefined
  onCambio: (periodoId: string) => void
}) {
  const { singular } = useRotuloPeriodo()
  if (periodos.length === 0) return null

  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="text-[11px] font-semibold text-on-surface-variant">{singular}</span>
      <div
        role="radiogroup"
        aria-label={singular}
        className="flex items-center gap-0.5 rounded-full border border-outline-variant bg-surface-container p-[3px]"
      >
        {periodos.map(p => {
          const activo = p.id === valor
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={activo}
              title={`${p.nombre}${p.id === enCurso ? ' · en curso' : ''}${p.cerradoEn ? ' · cerrado' : ''}`}
              onClick={() => onCambio(p.id)}
              className={`relative flex h-[26px] min-w-[38px] items-center justify-center rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                activo
                  ? 'bg-surface text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {p.nombre.split(' ')[0]}
              {p.id === enCurso && (
                <span
                  aria-hidden
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary"
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
