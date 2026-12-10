import { useState } from 'react'
import type { AulaPanel } from '../../datos'
import { useAsignacionesDeAula } from '../../datos'
import MaterialDeAsignacion from '../academico/MaterialDeAsignacion'
import PestanasCurso from './PestanasCurso'

/* ────────────────────────────────────────────────────────────
   Actividades del aula: una pestaña por curso y, dentro, el
   material de ese curso con su editor. El editor es el mismo que
   usa la ficha del curso —`MaterialDeAsignacion`—; acá solo se
   elige a qué curso del aula se entra.
   ──────────────────────────────────────────────────────────── */

export default function ActividadesAula({
  aula,
  busqueda,
}: {
  aula: AulaPanel
  busqueda: string
}) {
  const { asignaciones, cargando, error } = useAsignacionesDeAula(aula.id)

  const [asignacionId, setAsignacionId] = useState<string | null>(null)
  /* El primer curso mientras no se elija otro: se deriva en el render en lugar
     de fijarlo desde un efecto, que dejaría un paso con la lista ya cargada y
     la columna vacía. */
  const elegida = asignaciones.find(a => a.id === asignacionId) ?? asignaciones[0] ?? null

  return (
    <MaterialDeAsignacion
      key={elegida?.id ?? 'sin-curso'}
      asignacionId={elegida?.id}
      curso={elegida?.curso ?? ''}
      busqueda={busqueda}
      cargandoPestanas={cargando && asignaciones.length === 0}
      errorPestanas={error}
      sinAsignacion={{
        titulo: 'Este aula todavía no tiene cursos',
        texto: 'Asigná un curso al aula para ver lo que su docente publique.',
      }}
      pestanas={
        asignaciones.length > 0 ? (
          <PestanasCurso
            cursos={asignaciones.map(a => a.curso)}
            activo={elegida?.curso ?? ''}
            onElegir={curso => {
              const destino = asignaciones.find(a => a.curso === curso)
              if (destino) setAsignacionId(destino.id)
            }}
          />
        ) : undefined
      }
    />
  )
}
