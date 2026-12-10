import { Circle, CircleCheck, CircleMinus, CircleSlash, CircleX, Clock } from 'lucide-react'
import type { DiaDeAlumno, EstadoDelDia } from '@kooaly/api'

const ESTADOS: Record<EstadoDelDia, { label: string; icono: typeof CircleCheck; celda: string; glifo: string }> = {
  asistio: { label: 'Asistió', icono: CircleCheck, celda: 'bg-success-container text-on-success-container', glifo: 'text-success' },
  tardanza: { label: 'Llegó tarde', icono: Clock, celda: 'bg-warning-container text-on-warning-container', glifo: 'text-warning' },
  parcial: { label: 'Faltó a alguna clase', icono: CircleMinus, celda: 'bg-warning-container text-on-warning-container', glifo: 'text-warning' },
  falta: { label: 'No asistió', icono: CircleX, celda: 'bg-error-container text-on-error-container', glifo: 'text-error' },
  justificado: { label: 'Justificada', icono: CircleSlash, celda: 'bg-primary-container text-on-primary-container', glifo: 'text-primary' },
  'sin-registro': { label: 'Sin registro', icono: Circle, celda: 'text-on-surface-variant', glifo: 'text-outline' },
}
const ORDEN: EstadoDelDia[] = ['asistio', 'tardanza', 'parcial', 'justificado', 'falta', 'sin-registro']
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const
const numeroDeDia = (iso: string) => Number(iso.slice(8, 10))

/** Misma rejilla mensual que ve el alumno, alimentada con el historial del
 * hijo seleccionado y sin acciones administrativas. */
export default function CalendarioAsistencia({ dias, mes }: { dias: DiaDeAlumno[]; mes: Date }) {
  const porDia = new Map(dias.map(dia => [numeroDeDia(dia.dia), dia.estado]))
  const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const huecos = (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7
  const presentes = ORDEN.filter(estado => [...porDia.values()].includes(estado))

  return <div className="mt-4 border-t border-outline-variant pt-3">
    <p className="pb-2 text-[11px] font-semibold uppercase leading-4 tracking-wide text-on-surface-variant">Día por día</p>
    <div className="grid grid-cols-7 gap-y-1">
      {DIAS.map((dia, indice) => <span key={`${dia}-${indice}`} aria-hidden className="pb-1 text-center text-[10px] font-bold leading-4 text-on-surface-variant">{dia}</span>)}
      {Array.from({ length: huecos }, (_, indice) => <span key={`hueco-${indice}`} aria-hidden />)}
      {Array.from({ length: cuantos }, (_, indice) => {
        const numero = indice + 1
        const estado = porDia.get(numero)
        const tono = estado ? ESTADOS[estado] : null
        return <span key={numero} className="flex items-center justify-center"><span title={tono ? `${numero}: ${tono.label}` : undefined} className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-[11px] tabular-nums leading-none ${tono ? `font-bold ${tono.celda}` : 'font-normal text-on-surface-variant/45'}`}>{numero}</span></span>
      })}
    </div>
    {presentes.length > 0 && <ul className="mt-3 flex flex-col gap-1">{presentes.map(estado => {
      const { label, icono: Icono, glifo } = ESTADOS[estado]
      const cuantas = [...porDia.values()].filter(valor => valor === estado).length
      return <li key={estado} className="flex items-center gap-2"><Icono size={13} strokeWidth={2} className={`shrink-0 ${glifo}`} /><span className="min-w-0 flex-1 truncate text-[12px] font-normal leading-5 text-on-surface-variant">{label}</span><span className="shrink-0 text-[12px] font-semibold leading-5 tabular-nums text-on-surface">{cuantas} {cuantas === 1 ? 'día' : 'días'}</span></li>
    })}</ul>}
  </div>
}
