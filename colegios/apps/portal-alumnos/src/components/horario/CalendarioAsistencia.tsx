import { Circle, CircleCheck, CircleMinus, CircleSlash, CircleX, Clock } from 'lucide-react'
import type { DiaDeAlumno, EstadoDelDia } from '@kooaly/api'

/**
 * El mes, día por día, dentro del panel de asistencia.
 *
 * ── Por qué un calendario y no una lista ────────────────────
 *
 * La asistencia de un alumno es de la jornada, no de una materia: si no vino
 * el martes, no vino a ninguna de sus clases del martes. Contarla por curso
 * —«Matemática: 2 faltas, Historia: 2 faltas»— repite cuatro veces el mismo
 * día y hace parecer que hay ocho ausencias donde hay dos.
 *
 * Puesto en rejilla, en cambio, el mes se lee de un vistazo: dónde caen las
 * faltas, si se agrupan en una semana, si las tardanzas son siempre el mismo
 * día. Eso es lo que un alumno puede hacer algo con ello.
 *
 * ── El número, no el glifo ──────────────────────────────────
 *
 * En la celda va el número del día y el color dice qué pasó; los glifos van
 * en la leyenda de abajo, que es donde se pueden leer. A 26px, un icono y una
 * cifra juntos no entran sin que sobre uno de los dos, y el número es el que
 * no se puede quitar: sin él la rejilla deja de ser un calendario.
 *
 * El color nunca va solo, además: cada estado tiene su glifo justo debajo,
 * así que quien no distinga el verde del ámbar sigue teniendo cómo saberlo.
 */

/** Los seis estados que puede tener una jornada, con su glifo y su tinte. */
const ESTADOS: Record<
  EstadoDelDia,
  { label: string; icono: typeof CircleCheck; celda: string; glifo: string }
> = {
  asistio: {
    label: 'Asistió',
    icono: CircleCheck,
    celda: 'bg-success-container text-on-success-container',
    glifo: 'text-success',
  },
  tardanza: {
    label: 'Llegó tarde',
    icono: Clock,
    celda: 'bg-warning-container text-on-warning-container',
    glifo: 'text-warning',
  },
  /* Vino, pero se perdió alguna clase del día: ni presente ni ausente. */
  parcial: {
    label: 'Faltó a alguna clase',
    icono: CircleMinus,
    celda: 'bg-warning-container text-on-warning-container',
    glifo: 'text-warning',
  },
  falta: {
    label: 'No asistió',
    icono: CircleX,
    celda: 'bg-error-container text-on-error-container',
    glifo: 'text-error',
  },
  justificado: {
    label: 'Justificada',
    icono: CircleSlash,
    celda: 'bg-primary-container text-on-primary-container',
    glifo: 'text-primary',
  },
  'sin-registro': {
    label: 'Sin registro',
    icono: Circle,
    celda: 'text-on-surface-variant',
    glifo: 'text-outline',
  },
}

/** Orden de la leyenda: de lo mejor a lo peor, y el hueco al final. */
const ORDEN: EstadoDelDia[] = [
  'asistio',
  'tardanza',
  'parcial',
  'justificado',
  'falta',
  'sin-registro',
]

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const

/**
 * El día del mes que trae el backend, sin pasar por `Date`.
 *
 * `new Date('2026-09-01')` se interpreta como medianoche UTC y en Lima
 * —cinco horas por detrás— retrocede al 31 de agosto: el calendario entero
 * saldría corrido un día. La cadena ya viene en `YYYY-MM-DD`, así que se lee
 * tal cual.
 */
function numeroDeDia(iso: string): number {
  return Number(iso.slice(8, 10))
}

export default function CalendarioAsistencia({
  dias,
  mes,
}: {
  dias: DiaDeAlumno[]
  /** El mes que se está pintando; de él salen los huecos y el largo. */
  mes: Date
}) {
  const porDia = new Map(dias.map(d => [numeroDeDia(d.dia), d.estado]))

  const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  /* Cuántas casillas vacías van antes del día 1 para que caiga en su columna.
     La semana empieza en lunes y `getDay()` en domingo, de ahí el corrimiento. */
  const huecos = (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7

  /* Solo los estados que de verdad aparecieron este mes: una leyenda con las
     seis filas siempre puestas obliga a leerlas todas para descubrir que
     cuatro están en cero. */
  const presentes = ORDEN.filter(estado => [...porDia.values()].includes(estado))

  return (
    <div className="mt-4 border-t border-outline-variant pt-3">
      <p className="pb-2 text-[11px] font-semibold uppercase leading-4 tracking-wide text-on-surface-variant">
        Día por día
      </p>

      <div className="grid grid-cols-7 gap-y-1">
        {DIAS.map((dia, indice) => (
          <span
            key={`${dia}-${indice}`}
            aria-hidden
            className="pb-1 text-center text-[10px] font-bold leading-4 text-on-surface-variant"
          >
            {dia}
          </span>
        ))}

        {Array.from({ length: huecos }, (_, i) => (
          <span key={`hueco-${i}`} aria-hidden />
        ))}

        {Array.from({ length: cuantos }, (_, i) => {
          const numero = i + 1
          const estado = porDia.get(numero)
          const tono = estado ? ESTADOS[estado] : null

          return (
            <span key={numero} className="flex items-center justify-center">
              <span
                /* Sin registro no lleva pastilla: el mes está lleno de días
                   sin clase —fines de semana, feriados— y teñirlos todos
                   dejaría la rejilla sin nada que destacar. */
                title={tono ? `${numero}: ${tono.label}` : undefined}
                className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-[11px] tabular-nums leading-none ${
                  tono
                    ? `font-bold ${tono.celda}`
                    : 'font-normal text-on-surface-variant/45'
                }`}
              >
                {numero}
              </span>
            </span>
          )
        })}
      </div>

      {presentes.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          {presentes.map(estado => {
            const { label, icono: Icono, glifo } = ESTADOS[estado]
            const cuantas = [...porDia.values()].filter(e => e === estado).length
            return (
              <li key={estado} className="flex items-center gap-2">
                <Icono size={13} strokeWidth={2} className={`shrink-0 ${glifo}`} />
                <span className="min-w-0 flex-1 truncate text-[12px] font-normal leading-5 text-on-surface-variant">
                  {label}
                </span>
                <span className="shrink-0 text-[12px] font-semibold leading-5 tabular-nums text-on-surface">
                  {cuantas} {cuantas === 1 ? 'día' : 'días'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
