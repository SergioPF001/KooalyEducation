import { Pencil, Trash2 } from 'lucide-react'
import { CalendarioHorarioSemanal } from '@kooaly/api'
import { MenuOpciones } from '../ui/explorador'
import { diasHorario, type Bloque } from '../../data/horario'

/** Calendario común; este adaptador añade exclusivamente las acciones CRUD. */
export default function CalendarioSemanal({
  bloques,
  onEditar,
  onEliminar,
}: {
  bloques: Bloque[]
  onEditar?: (bloque: Bloque) => void
  onEliminar?: (bloque: Bloque) => void
}) {
  return (
    <CalendarioHorarioSemanal
      bloques={bloques}
      dias={diasHorario}
      altoHora={120}
      minWidth={752}
      acciones={bloque => {
        const opciones = [
          ...(onEditar ? [{ icono: Pencil, label: 'Editar', onClick: () => onEditar(bloque) }] : []),
          ...(onEliminar
            ? [{ icono: Trash2, label: 'Eliminar', onClick: () => onEliminar(bloque), peligro: true }]
            : []),
        ]
        return opciones.length ? (
          <MenuOpciones
            etiqueta={bloque.titulo}
            tamano={14}
            opciones={opciones}
            /* El calendario recorta su propio scroll: el menú sale al body. */
            flotante
          />
        ) : null
      }}
    />
  )
}
