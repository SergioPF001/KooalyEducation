import { useState } from 'react'
import type { CursoPanel } from '../../datos'
import { useAsignacionesDeCurso } from '../../datos'
import MaterialDeAsignacion from '../academico/MaterialDeAsignacion'
import PestanasCurso from '../aulas/PestanasCurso'

/* ────────────────────────────────────────────────────────────
   Actividades del curso: una pestaña por cada aula donde se
   dicta y, dentro, su material con el editor completo —crear,
   editar y eliminar material, tareas y evaluaciones, y corregir
   sus notas—.

   Es exactamente el de Aulas: las dos pantallas usan
   `MaterialDeAsignacion`, y la única diferencia es el orden en
   que se llega a la asignación. Allá se elige el curso del aula;
   acá, el aula del curso.
   ──────────────────────────────────────────────────────────── */

export default function ActividadesCurso({
  curso,
  busqueda,
}: {
  curso: CursoPanel
  busqueda: string
}) {
  const { secciones, cargando, error } = useAsignacionesDeCurso(curso.id)

  const [seccionId, setSeccionId] = useState<string | null>(null)
  /* La primera aula mientras no se elija otra: se deriva en el render en
     lugar de fijarla desde un efecto, que dejaría un paso con la lista ya
     cargada y el panel vacío. */
  const seccion = secciones.find(s => s.id === seccionId) ?? secciones[0] ?? null

  return (
    <MaterialDeAsignacion
      key={seccion?.id ?? 'sin-seccion'}
      asignacionId={seccion?.id}
      curso={curso.nombre}
      busqueda={busqueda}
      cargandoPestanas={cargando && secciones.length === 0}
      errorPestanas={error}
      sinAsignacion={{
        titulo: 'Este curso todavía no se dicta',
        texto: 'Asignalo a un aula desde la configuración del aula para ver lo que publique su docente.',
      }}
      pestanas={
        secciones.length > 0 ? (
          <PestanasCurso
            cursos={secciones.map(s => s.aula)}
            activo={seccion?.aula ?? ''}
            onElegir={aula => {
              const destino = secciones.find(s => s.aula === aula)
              if (destino) setSeccionId(destino.id)
            }}
          />
        ) : undefined
      }
    />
  )
}
