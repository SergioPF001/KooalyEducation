import { useMemo } from 'react'
import { AgendaHorario, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import TopNavBar from '../../components/layout/TopNavBar'
import { rutaCurso } from '../../data/cursos'
import { useActividades, useHorario } from '../../datos'

export default function HorarioPage() {
  const { bloques, cargando, refrescando, error, recargar } = useHorario()
  const tareas = useActividades()
  const releyendo = useRefrescoVisible(refrescando || tareas.refrescando)
  const eventos = useMemo(() => bloques.map(b => ({ ...b, docente: b.profesor })), [bloques])
  const entregas = useMemo(() => tareas.actividades.map(a => ({
    id: a.id, titulo: a.titulo, curso: a.curso, vence: a.vence, ruta: a.ruta, tipo: a.tipo,
    docente: bloques.find(b => b.asignacionId === a.asignacionId)?.profesor,
  })), [tareas.actividades, bloques])

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={error} recargar={recargar} que="tu horario" /></div>}
          {tareas.error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={tareas.error} recargar={tareas.recargar} que="las tareas del horario" /></div>}
          <AgendaHorario bloques={eventos} entregas={entregas} cargando={(cargando && bloques.length === 0) || tareas.cargando || releyendo} rutaBloque={b => b.asignacionId ? rutaCurso(b.asignacionId) : undefined} />
        </main>
      </div>
    </div>
  )
}
