import { Crown, Plus, Trash2 } from 'lucide-react'
import { MenuOpciones } from '../selectores/MenuOpciones'
import type { AlumnoParaGrupo, GrupoTarea } from '../tipos'

/** Los alumnos sin equipo se asignan una sola vez; la corona identifica al líder. */
export function EditorGrupos({ alumnos, grupos, onCambio }: {
  alumnos: AlumnoParaGrupo[]
  grupos: GrupoTarea[]
  onCambio: (grupos: GrupoTarea[]) => void
}) {
  const asignados = new Set(grupos.flatMap(g => g.alumnoIds))
  const disponibles = alumnos.filter(a => !asignados.has(a.alumnoId))
  const nombreDe = (id: string) => {
    const alumno = alumnos.find(a => a.alumnoId === id)
    return alumno ? `${alumno.nombres} ${alumno.apellidos}` : 'Alumno no matriculado'
  }
  const modificar = (id: string, cambio: (grupo: GrupoTarea) => GrupoTarea) =>
    onCambio(grupos.map(g => g.id === id ? cambio(g) : g))

  return <div className="flex flex-col gap-3">
    <p className="text-sm text-on-surface-variant">Asigná a todos los alumnos a un equipo y elegí un líder para cada uno.</p>
    {grupos.map((grupo, i) => <div key={grupo.id} className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
      <div className="mb-3 flex items-center gap-2">
        <input aria-label={`Nombre del grupo ${i + 1}`} value={grupo.nombre}
          onChange={e => modificar(grupo.id, g => ({ ...g, nombre: e.target.value }))}
          className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface" />
        <button type="button" aria-label={`Eliminar ${grupo.nombre}`} onClick={() => onCambio(grupos.filter(g => g.id !== grupo.id))}
          className="rounded-lg p-2 text-error hover:bg-error-container"><Trash2 size={17} /></button>
      </div>
      <div className="flex flex-col gap-2">
        {grupo.alumnoIds.map(id => <div key={id} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate">{nombreDe(id)}</span>
          <button type="button" aria-label={`Elegir a ${nombreDe(id)} como líder`} title="Líder del grupo"
            onClick={() => modificar(grupo.id, g => ({ ...g, liderAlumnoId: id }))}
            className={id === grupo.liderAlumnoId ? 'text-amber-500' : 'text-on-surface-variant'}>
            <Crown size={20} fill={id === grupo.liderAlumnoId ? 'currentColor' : 'none'} />
          </button>
          <button type="button" aria-label={`Quitar a ${nombreDe(id)}`} onClick={() => modificar(grupo.id, g => ({
            ...g, alumnoIds: g.alumnoIds.filter(x => x !== id), liderAlumnoId: g.liderAlumnoId === id ? (g.alumnoIds.find(x => x !== id) ?? '') : g.liderAlumnoId,
          }))} className="text-error"><Trash2 size={16} /></button>
        </div>)}
      </div>
      {/* El menú propio de los portales en lugar del `select` nativo, que no
          sigue el tema y abre un panel del sistema. */}
      {disponibles.length ? (
        <MenuOpciones
          valor=""
          opciones={disponibles.map(a => ({ valor: a.alumnoId, etiqueta: `${a.apellidos}, ${a.nombres}` }))}
          onCambio={id => modificar(grupo.id, g => ({ ...g, alumnoIds: [...g.alumnoIds, id], liderAlumnoId: g.liderAlumnoId || id }))}
          etiqueta={`Añadir alumno a ${grupo.nombre}`}
          rotulo="Añadir alumno…"
          anchoPanel={280}
          claseBoton="mt-3 flex w-full items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2 text-left text-sm text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        />
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-outline-variant px-3 py-2 text-sm text-on-surface-variant">
          Todos los alumnos están asignados
        </p>
      )}
    </div>)}
    <button type="button" onClick={() => onCambio([...grupos, { id: `grupo-${Date.now()}-${grupos.length}`, nombre: `Grupo ${grupos.length + 1}`, liderAlumnoId: '', alumnoIds: [] }])}
      className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-primary px-3 py-2 text-sm font-semibold text-primary">
      <Plus size={17} /> Crear grupo
    </button>
    <p className="text-xs text-on-surface-variant">{disponibles.length} alumno{disponibles.length === 1 ? '' : 's'} sin grupo</p>
  </div>
}
