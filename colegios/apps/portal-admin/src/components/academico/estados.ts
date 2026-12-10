import {
  Circle,
  CircleCheck,
  CircleMinus,
  CircleSlash,
  CircleX,
  Clock,
  type LucideIcon,
} from 'lucide-react'
import type { EstadoAsistencia } from '../../data/asistencia'

/** Rótulo, glifo y tono de cada estado de asistencia; los comparten la tabla
 *  del aula y los registros de entrada y salida. */
export const estadosAsistencia: {
  key: EstadoAsistencia
  label: string
  icono: LucideIcon
  tono: string
}[] = [
  { key: 'asistio', label: 'Asistió', icono: CircleCheck, tono: 'text-tertiary' },
  { key: 'tardanza', label: 'Tardanza', icono: Clock, tono: 'text-warning' },
  /* Vino, pero se perdió alguna clase del día: ni presente ni ausente. */
  { key: 'parcial', label: 'Faltó a alguna clase', icono: CircleMinus, tono: 'text-warning' },
  { key: 'falta', label: 'No asistió', icono: CircleX, tono: 'text-error' },
  { key: 'justificado', label: 'Justificada', icono: CircleSlash, tono: 'text-primary' },
  { key: 'sin-registro', label: 'Sin registro', icono: Circle, tono: 'text-outline' },
]

export const porEstadoAsistencia = Object.fromEntries(
  estadosAsistencia.map(e => [e.key, e])
) as Record<EstadoAsistencia, (typeof estadosAsistencia)[number]>
