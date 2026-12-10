import { Check } from 'lucide-react'
import type { Actividad } from '../lib/tipos'
import { fechaHora } from '../lib/formato'
import { unir } from './ui'

const ETAPAS = ['Solicitud', 'Revisión', 'Pago', 'Implementación', 'En línea']

export function Progreso({ etapa, detenido }: { etapa: number; detenido?: boolean }) {
  return (
    <ol className="flex items-center gap-1.5 sm:gap-2" aria-label="Avance de la contratación">
      {ETAPAS.map((nombre, i) => {
        const hecho = i < etapa
        const actual = i === etapa
        return (
          <li key={nombre} className="flex min-w-0 flex-1 flex-col gap-2" aria-current={actual ? 'step' : undefined}>
            <span
              className={unir(
                'h-1.5 rounded-full',
                hecho ? 'bg-action' : actual ? (detenido ? 'bg-error' : 'bg-brand-200') : 'bg-surface-container-high',
              )}
            />
            <span
              className={unir(
                'hidden items-center gap-1 truncate text-xs font-medium sm:flex',
                hecho ? 'text-primary' : actual ? 'text-on-surface' : 'text-text-muted',
              )}
            >
              {hecho && <Check size={12} strokeWidth={3} />}
              {nombre}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** La historia de una solicitud o suscripción, de lo más nuevo a lo más viejo. */
export function Linea({ actividad, equipo }: { actividad: Actividad[]; equipo?: boolean }) {
  if (!actividad.length) return <p className="text-sm text-on-surface-variant">Todavía no hay movimientos.</p>
  return (
    <ol className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-outline-variant">
      {actividad.map((a) => (
        <li key={a.id} className="relative flex gap-3.5 pl-0">
          <span className={unir('relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-surface', a.tipo === 'nota' ? 'bg-outline' : 'bg-action')} />
          <div className="min-w-0">
            <p className="text-sm leading-relaxed text-on-surface">{a.texto}</p>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              {fechaHora(a.creado_en)}
              {a.autor && ` · ${a.autor}`}
              {equipo && !a.visible_cliente && ' · Solo equipo'}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
