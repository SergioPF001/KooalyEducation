import { useEffect, useMemo, useRef, useState } from 'react'
import { MessagesSquare } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
/* Componentes compartidos de Alumnos: la experiencia visual no se bifurca. */
import Burbuja from '../../../../portal-alumnos/src/components/mensajeria/Burbuja'
import CabeceraChat from '../../../../portal-alumnos/src/components/mensajeria/CabeceraChat'
import IndicadorEscribiendo from '../../../../portal-alumnos/src/components/mensajeria/IndicadorEscribiendo'
import ListaChats, { type FiltroChats } from '../../../../portal-alumnos/src/components/mensajeria/ListaChats'
import Redactor from '../../../../portal-alumnos/src/components/mensajeria/Redactor'
import { HiloMensajesEsqueleto } from '../../../../portal-alumnos/src/components/esqueletos/Mensajeria'
import { EstadoCarga, usePantallaAncha } from '@kooaly/api'
import { useChat, useCuenta } from '../../datos'
import { adelanto } from '../../data/mensajeria'

export default function MensajesPage() {
  const cuenta = useCuenta()
  const [enElHilo, setEnElHilo] = useState(false)
  /* Un chat se da por leído solo si su hilo está a la vista: siempre en
     pantalla ancha y, en el teléfono, después de abrirlo. */
  const pantallaAncha = usePantallaAncha()
  const {
    conversaciones, gente, directorio, activa, activaId, abrir, enviar,
    adjuntos, adjuntar, quitarAdjunto, limpiarAdjuntos, escribirA, silenciar,
    archivar, cargandoChats, cargandoHilo, error, recargar,
  } = useChat({ hiloVisible: enElHilo || pantallaAncha })
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<FiltroChats>('todos')
  const [busquedaHilo, setBusquedaHilo] = useState('')
  const [texto, setTexto] = useState('')
  const feedRef = useRef<HTMLDivElement>(null)

  const chatsVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const base = filtro === 'grupos' ? conversaciones.filter(c => c.esGrupo) : conversaciones
    if (!q) return base
    return base.filter(c => c.nombre.toLowerCase().includes(q) || adelanto(c).toLowerCase().includes(q))
  }, [conversaciones, busqueda, filtro])

  /* El backend restringe estos contactos a los docentes de los cursos
     vigentes de los hijos y al tutor de su aula; la pantalla nunca recibe el
     directorio total. Como la lista es corta, se ofrece entera sin buscar:
     un padre no tiene por qué saber el nombre del profesor para escribirle.
     Vienen agrupados por hijo, con el tutor primero y marcado. Sin buscar,
     quien ya tiene chat abierto sale arriba, en sus conversaciones; al
     buscar van todos al desplegable, que abre el chat que ya había. */
  const personasVisibles = useMemo(() => {
    if (filtro === 'grupos') return []
    const q = busqueda.trim().toLowerCase()
    if (q) {
      return directorio.filter(p =>
        p.nombre.toLowerCase().includes(q) || p.usuario.toLowerCase().includes(q) || p.correo.toLowerCase().includes(q)
      )
    }
    const abiertos = new Set(conversaciones.map(c => c.personaId).filter(Boolean))
    return directorio.filter(p => !abiertos.has(p.id))
  }, [conversaciones, directorio, busqueda, filtro])

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [activaId, activa?.mensajes.length])

  function elegirConversacion(id: string) {
    abrir(id)
    setEnElHilo(true)
    setTexto('')
    limpiarAdjuntos()
    setBusquedaHilo('')
  }

  async function abrirChatCon(persona: { id: string }) {
    setBusqueda('')
    setEnElHilo(true)
    await escribirA(persona.id)
  }

  async function enviarMensaje() {
    const cuerpo = texto.trim()
    if (!cuerpo && adjuntos.length === 0) return
    setTexto('')
    await enviar(cuerpo)
  }

  const mensajesVisibles = useMemo(() => {
    if (!activa) return []
    const q = busquedaHilo.trim().toLowerCase()
    return q ? activa.mensajes.filter(m => m.texto?.toLowerCase().includes(q)) : activa.mensajes
  }, [activa, busquedaHilo])

  function silenciarActiva() {
    if (activa) void silenciar(activa.id, !activa.silenciada)
  }

  function eliminarActiva() {
    if (!activa) return
    void archivar(activa.id)
    setBusquedaHilo('')
    setEnElHilo(false)
  }

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />
      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0"><TopNavBar /></div>
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface pb-20 md:pb-0">
          {/* Solo el aviso de error: la primera vez, la espera la cuenta el
              esqueleto de la lista, dentro de su columna. */}
          {error && <div className="shrink-0 px-4 pt-4"><EstadoCarga cargando={false} error={error} recargar={recargar} que="tus conversaciones" /></div>}

          {/* Igual que en el portal del alumno: sin cajas, la columna de chats
              pegada al borde y separada del hilo por un filete gris. */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <aside className={`min-w-0 shrink-0 flex-col overflow-hidden border-outline-variant lg:w-[320px] lg:border-r ${enElHilo ? 'hidden lg:flex' : 'flex w-full'}`}>
              <ListaChats cargando={cargandoChats && chatsVisibles.length === 0} conversaciones={chatsVisibles} activaId={activaId ?? ''} busqueda={busqueda} filtro={filtro} personas={personasVisibles} encabezado={{ titulo: 'Chat', volver: { texto: 'Volver a los cursos', to: '/home' } }} onBuscar={setBusqueda} onFiltrar={setFiltro} onElegir={elegirConversacion} onAbrirCon={abrirChatCon} />
            </aside>

            <section className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:flex ${enElHilo ? 'flex' : 'hidden'}`}>
              {activa ? (
                <>
                  <CabeceraChat conversacion={activa} gente={gente} busqueda={busquedaHilo} onBuscar={setBusquedaHilo} onVolver={() => setEnElHilo(false)} onSilenciar={silenciarActiva} onEliminar={eliminarActiva} />
                  <div ref={feedRef} className="scroll-con-flechas my-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6">
                    {cargandoHilo && mensajesVisibles.length === 0 ? <HiloMensajesEsqueleto /> : mensajesVisibles.length === 0 ? (
                      <p className="py-16 text-center text-sm font-medium text-on-surface-variant">{busquedaHilo.trim() ? 'Ningún mensaje coincide con lo que buscás.' : 'Escribí el primer mensaje de esta conversación.'}</p>
                    ) : (
                      <div className="flex flex-col gap-5 py-1">
                        {mensajesVisibles.map(m => <div key={m.id} className="flex flex-col gap-5">
                          {m.divisor && !busquedaHilo.trim() && <SeparadorFecha rotulo={m.divisor} />}
                          <Burbuja mensaje={m} gente={gente} miAvatar={cuenta.avatar ?? undefined} resaltar={busquedaHilo} />
                        </div>)}
                        {!busquedaHilo.trim() && <IndicadorEscribiendo nombres={activa.escribiendo} gente={gente} />}
                      </div>
                    )}
                  </div>
                  <Redactor miNombre={cuenta.nombreCompleto} miAvatar={cuenta.avatar ?? undefined} texto={texto} adjuntos={adjuntos} onTexto={setTexto} onAdjuntar={adjuntar} onQuitarAdjunto={quitarAdjunto} onEnviar={enviarMensaje} />
                </>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
                  <MessagesSquare size={40} strokeWidth={1.5} className="text-outline-variant" />
                  <p className="text-sm font-bold text-on-surface">Elegí una conversación</p>
                  <p className="text-[13px] text-on-surface-variant">O elegí a uno de los docentes de tus hijos para escribirle.</p>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}

function SeparadorFecha({ rotulo }: { rotulo: string }) {
  return <div className="flex items-center gap-3"><span className="h-px flex-1 bg-outline-variant" /><span className="shrink-0 text-xs font-medium leading-4 text-on-surface-variant">{rotulo}</span><span className="h-px flex-1 bg-outline-variant" /></div>
}
