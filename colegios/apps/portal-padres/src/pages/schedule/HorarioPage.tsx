import { useMemo } from 'react'
import { AgendaHorario, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import { useChild } from '../../context/child-context'
import { useEntregasHorarioDe, useHorarioDe } from '../../datos'

export default function HorarioPage() {
  const { selectedChildId } = useChild()
  const { bloques, cargando, refrescando, error, recargar } = useHorarioDe(selectedChildId)
  const tareas = useEntregasHorarioDe(selectedChildId)
  const releyendo = useRefrescoVisible(refrescando || tareas.refrescando)
  const eventos = useMemo(() => bloques.map(b => ({ ...b, docente: b.profesor })), [bloques])

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />
      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={error} recargar={recargar} que="el horario" /></div>}
          {tareas.error && <div className="px-6 pt-6"><EstadoCarga cargando={false} error={tareas.error} recargar={tareas.recargar} que="las tareas del horario" /></div>}
          <AgendaHorario bloques={eventos} entregas={tareas.entregas} cargando={cargando || tareas.cargando || releyendo} />
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
