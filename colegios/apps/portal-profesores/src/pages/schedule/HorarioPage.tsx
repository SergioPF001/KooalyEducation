import { useMemo } from 'react'
import { AgendaHorario, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { rutaCurso } from '../../data/cursos'
import { useActividadesDocente, useHorario } from '../../datos'

export default function HorarioPage() {
  const { bloques, cargando, refrescando, error, recargar } = useHorario()
  const tareas = useActividadesDocente()
  const releyendo = useRefrescoVisible(refrescando || tareas.refrescando)
  const entregas = useMemo(() => tareas.actividades.filter(a => a.estado !== 'Borrador').map(a => ({
    id: a.id, titulo: a.titulo, curso: a.curso, vence: a.vence, tipo: a.tipo,
    ruta: `/clases/${a.cursoId}/${a.tipo === 'Evaluación' ? 'evaluacion' : 'tarea'}/${a.id}`,
    docente: bloques.find(b => b.cursoId === a.cursoId)?.docente,
  })), [tareas.actividades, bloques])

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />
      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={error} recargar={recargar} que="tu horario" /></div>}
          {tareas.error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={tareas.error} recargar={tareas.recargar} que="las tareas del horario" /></div>}
          <AgendaHorario bloques={bloques} entregas={entregas} cargando={(cargando && bloques.length === 0) || tareas.cargando || releyendo} rutaBloque={b => b.cursoId ? rutaCurso(b.cursoId) : undefined} />
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
