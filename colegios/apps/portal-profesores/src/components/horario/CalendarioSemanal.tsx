import { Link } from 'react-router-dom'
import { CalendarioHorarioSemanal } from '@kooaly/api'
import { rutaCurso } from '../../data/cursos'
import { diasHorario, type Bloque } from '../../data/horario'

/** Calendario común, con el enlace propio del portal docente. */
export default function CalendarioSemanal({
  bloques,
  fechas,
  hoy,
}: {
  bloques: Bloque[]
  fechas: Date[]
  hoy: Date
}) {
  return (
    <CalendarioHorarioSemanal
      bloques={bloques}
      dias={diasHorario}
      fechas={fechas}
      hoy={hoy}
      envolverTarjeta={(bloque, tarjeta) =>
        bloque.cursoId ? (
          <Link
            to={rutaCurso(bloque.cursoId)}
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
