import { useState } from 'react'
import { EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import {
  useAccionesHorario,
  useAsignacionesDeAula,
  useHorarioDeAula,
  type AulaPanel as Aula,
} from '../../datos'
import CalendarioSemanal from '../academico/CalendarioSemanal'
import { HorarioAulaEsqueleto } from '../esqueletos/Carga'
import NuevoBloqueForm from './NuevoBloqueForm'
import {
  diasConClase,
  franjaDe,
  horasSemanales,
  type Bloque,
} from '../../data/horario'

/**
 * Horario semanal del aula: el calendario con los bloques de todos sus cursos
 * y el panel para darlos de alta, moverlos o quitarlos.
 *
 * Todo se guarda en el servidor: antes el horario se generaba a partir de los
 * cursos del aula y lo que se editaba vivía en memoria, así que recargar la
 * página lo deshacía.
 */
export default function HorarioAula({
  aula,
  formularioAbierto = false,
  onCerrarFormulario,
}: {
  aula: Aula
  /** Lo abre el botón «Añadir curso» del encabezado de la página. */
  formularioAbierto?: boolean
  onCerrarFormulario?: () => void
}) {
  const { bloques, cargando, refrescando, error, recargar } = useHorarioDeAula(aula.id)
  const { agregar, editar, eliminar } = useAccionesHorario(recargar)
  const { asignaciones } = useAsignacionesDeAula(aula.id)

  /** Bloque abierto en el panel para editarlo. */
  const [editando, setEditando] = useState<Bloque | null>(null)

  const cerrarPanel = () => {
    setEditando(null)
    onCerrarFormulario?.()
  }

  /* Un cambio de horario hecho desde otra pestaña relee esto; con el panel
     de edición abierto no se pinta gris, que sería quitarle el formulario de
     debajo a quien lo está usando. */
  const releyendo = useRefrescoVisible(refrescando && !editando && !formularioAbierto)

  if ((cargando && bloques.length === 0) || releyendo) return <HorarioAulaEsqueleto />

  return (
    <>
      {/* Resumen de la sección */}
      <div className="flex shrink-0 flex-wrap items-center gap-2.5 pb-3 pt-[18px]">
        <h2 className="text-[13px] font-semibold text-on-surface">Horario</h2>
        <span className="text-[11px] font-medium text-on-surface-variant">
          {asignaciones.length} cursos · {horasSemanales(bloques)} horas semanales ·{' '}
          {diasConClase(bloques)} {franjaDe(bloques)}
        </span>
      </div>

      {error && (
        <EstadoCarga
          cargando={false}
          error={error}
          recargar={recargar}
          que="el horario del aula"
        />
      )}

      <CalendarioSemanal
        bloques={bloques}
        onEditar={setEditando}
        onEliminar={bloque => void eliminar(bloque.id)}
      />

      {(formularioAbierto || editando) && (
        <NuevoBloqueForm
          key={editando?.id ?? 'nuevo'}
          cursos={asignaciones}
          bloques={bloques}
          bloque={editando}
          onAgregar={nuevos => void agregar(aula.id, nuevos)}
          onEditar={(id, datos) => void editar(id, datos)}
          onCerrar={cerrarPanel}
        />
      )}
    </>
  )
}
