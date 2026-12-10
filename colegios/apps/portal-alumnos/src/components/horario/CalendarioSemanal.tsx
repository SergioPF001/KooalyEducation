import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CalendarioHorarioSemanal } from '@kooaly/api'
import { rutaCurso } from '../../data/cursos'
import { diasHorario, type Bloque } from '../../data/horario'

/** Adaptador del calendario compartido para la navegación del alumno. */
export default function CalendarioSemanal({
  bloques,
  fechas,
  hoy,
}: {
  bloques: Bloque[]
  fechas: Date[]
  hoy: Date
}) {
  const eventos = useMemo(
    () => bloques.map(bloque => ({ ...bloque, docente: bloque.profesor })),
    [bloques]
  )

  return (
    <CalendarioHorarioSemanal
      bloques={eventos}
      dias={diasHorario}
      fechas={fechas}
      hoy={hoy}
      envolverTarjeta={(bloque, tarjeta) =>
        bloque.asignacionId ? (
          <Link
            to={rutaCurso(bloque.asignacionId)}
            className="block h-full rounded-[7px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            {tarjeta}
          </Link>
        ) : (
          tarjeta
        )
      }
    />
  )
}
