import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CircleCheck, Clock3, MessageSquarePlus, Send, Ticket as IconoTicket, TriangleAlert } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { useDatos } from '../../lib/usarDatos'
import { CATEGORIA_TICKET, ESTADO_TICKET, fechaHora, hace } from '../../lib/formato'
import type { EstadoTicket, Miembro, ResumenSuscripcion, ResumenTicket, Ticket } from '../../lib/tipos'
import { AreaTexto, Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Insignia, Metrica, Selector, Tarjeta, Vacio, unir } from '../../components/ui'

const PRIORIDAD = { baja: 'Baja', media: 'Media', alta: 'Alta' }

function NuevoTicket({ abierto, onCerrar, suscripcionInicial }: { abierto: boolean; onCerrar: () => void; suscripcionInicial?: string }) {
  const navegar = useNavigate()
  const suscripciones = useDatos<ResumenSuscripcion[]>(abierto ? '/suscripciones' : null)
  const [datos, setDatos] = useState({ asunto: '', categoria: 'tecnico', prioridad: 'media', mensaje: '', suscripcionId: suscripcionInicial ?? '' })
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const { id } = await api<{ id: string }>('/tickets', 'POST', { ...datos, suscripcionId: datos.suscripcionId || undefined })
      navegar(`/soporte/${id}`)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialogo abierto={abierto} titulo="Nuevo ticket de soporte" onCerrar={onCerrar}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        {error && <Aviso tono="error">{error}</Aviso>}
        <Campo etiqueta="Asunto" value={datos.asunto} onChange={(e) => setDatos({ ...datos, asunto: e.target.value })} required minLength={4} maxLength={160} autoFocus />
        <div className="grid gap-4 sm:grid-cols-2">
          <Selector etiqueta="Tema" value={datos.categoria} onChange={(e) => setDatos({ ...datos, categoria: e.target.value })}>
            {Object.entries(CATEGORIA_TICKET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Selector>
          <Selector etiqueta="Urgencia" value={datos.prioridad} onChange={(e) => setDatos({ ...datos, prioridad: e.target.value })}>
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta: el servicio no funciona</option>
          </Selector>
        </div>
        {(suscripciones.datos?.length ?? 0) > 0 && (
          <Selector etiqueta="Institución" opcional value={datos.suscripcionId} onChange={(e) => setDatos({ ...datos, suscripcionId: e.target.value })}>
            <option value="">General</option>
            {suscripciones.datos!.map((s) => <option key={s.id} value={s.id}>{s.nombre_institucion}</option>)}
          </Selector>
        )}
        <AreaTexto etiqueta="Cuéntanos qué pasa" value={datos.mensaje} onChange={(e) => setDatos({ ...datos, mensaje: e.target.value })} required minLength={5} maxLength={5000} rows={6} />
        <Boton type="submit" cargando={enviando} icono={<Send size={16} />} className="mt-1 h-11">Enviar</Boton>
      </form>
    </Dialogo>
  )
}

export function Tickets() {
  const { equipo } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const [filtro, setFiltro] = useState<'abiertos' | EstadoTicket | ''>(equipo ? 'abiertos' : '')
  const ruta = filtro === 'abiertos' ? '/tickets?abiertos=1' : filtro ? `/tickets?estado=${filtro}` : '/tickets'
  const { datos, cargando, error } = useDatos<ResumenTicket[]>(ruta)
  const { datos: listadoCompleto } = useDatos<ResumenTicket[]>(equipo && filtro !== '' ? '/tickets' : null)
  const todos = listadoCompleto ?? datos ?? []
  const nuevo = parametros.get('nuevo') === '1'
  const cerrarNuevo = () => setParametros({}, { replace: true })

  return (
    <>
      <Encabezado
        titulo="Soporte"
        descripcion={equipo ? 'Tickets de los clientes. Los que esperan tu respuesta van primero.' : 'Tus consultas con el equipo de Kooaly.'}
        accion={!equipo && <Boton icono={<MessageSquarePlus size={16} />} onClick={() => setParametros({ nuevo: '1' })}>Nuevo ticket</Boton>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo={equipo ? 'Tickets recibidos' : 'Mis tickets'} valor={todos.length} detalle="En todos los estados" icono={<IconoTicket size={20} />} tono="violeta" />
        <Metrica titulo="En atención" valor={todos.filter(t => t.estado === 'abierto' || t.estado === 'en_progreso').length} detalle="Pendientes del equipo" icono={<Clock3 size={20} />} tono="azul" />
        <Metrica titulo={equipo ? 'Urgentes' : 'Por responder'} valor={todos.filter(t => equipo ? t.prioridad === 'alta' && t.estado !== 'resuelto' && t.estado !== 'cerrado' : t.estado === 'esperando_cliente').length} detalle={equipo ? 'Prioridad alta sin cerrar' : 'Esperan tu respuesta'} icono={equipo ? <TriangleAlert size={20} /> : <MessageSquarePlus size={20} />} tono="naranja" />
        <Metrica titulo="Resueltos" valor={todos.filter(t => t.estado === 'resuelto' || t.estado === 'cerrado').length} detalle="Conversaciones terminadas" icono={<CircleCheck size={20} />} tono="rosa" />
      </div>
      {equipo && (
        <div className="mb-5 flex flex-wrap gap-2">
          {([['abiertos', 'Pendientes'], ['esperando_cliente', 'Esperando cliente'], ['resuelto', 'Resueltos'], ['cerrado', 'Cerrados'], ['', 'Todos']] as const).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFiltro(k)}
              className={unir('rounded-[8px] px-3.5 py-1.5 text-sm font-medium', filtro === k ? 'bg-on-surface text-white' : 'border border-outline-variant bg-surface text-text-secondary hover:bg-surface-hover')}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {error && <Aviso tono="error">{error}</Aviso>}
      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={<IconoTicket size={28} strokeWidth={1.75} />} titulo={equipo ? 'Nada pendiente por aquí' : 'Aún no tienes tickets'} texto={equipo ? undefined : 'Si tienes una duda o un problema, abre un ticket y te respondemos lo antes posible.'} />
      ) : (
        <ul className="divide-y divide-outline-variant overflow-hidden rounded-[9px] border border-outline-variant bg-surface">
          {datos.map((t) => (
            <li key={t.id}>
              <Link to={`/soporte/${t.id}`} className="flex flex-col gap-2 px-5 py-4 hover:bg-surface-hover sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    <span className="mr-2 text-on-surface-variant">#{t.numero}</span>
                    {t.asunto}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                    {equipo && `${t.cliente_nombre}${t.nombre_institucion ? ` · ${t.nombre_institucion}` : ''} · `}
                    {CATEGORIA_TICKET[t.categoria]} · actualizado {hace(t.actualizado_en)}
                    {equipo && t.asignado_nombre && ` · ${t.asignado_nombre}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {equipo && t.prioridad === 'alta' && <Insignia tono="error">Urgente</Insignia>}
                  {!equipo && t.ultimo_es_equipo && t.estado === 'esperando_cliente' && <Insignia tono="info">Nueva respuesta</Insignia>}
                  <Insignia tono={ESTADO_TICKET[t.estado].tono}>{ESTADO_TICKET[t.estado].texto}</Insignia>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!equipo && <NuevoTicket abierto={nuevo} onCerrar={cerrarNuevo} suscripcionInicial={parametros.get('suscripcion') ?? undefined} />}
    </>
  )
}

export function TicketDetalle() {
  const { id } = useParams()
  const { usuario, equipo } = useSesion()
  const { datos: t, cargando, error, recargar } = useDatos<Ticket>(`/tickets/${id}`)
  const miembros = useDatos<Miembro[]>(equipo ? '/equipo/miembros' : null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  if (cargando && !t) return <Cargando />
  if (error || !t) return <Aviso tono="error">{error ?? 'No encontramos el ticket'}</Aviso>

  async function responder(e: FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    setFallo(null)
    try {
      await api(`/tickets/${id}/mensajes`, 'POST', { texto })
      setTexto('')
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setEnviando(false)
    }
  }

  async function cambiar(cambios: Record<string, unknown>) {
    setFallo(null)
    try {
      await api(`/tickets/${id}`, 'PATCH', cambios)
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    }
  }

  return (
    <>
      <Encabezado
        volver={<Link to="/soporte" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Soporte</Link>}
        titulo={<><span className="text-on-surface-variant">#{t.numero}</span> {t.asunto}</>}
        descripcion={`${CATEGORIA_TICKET[t.categoria]}${t.suscripcion ? ` · ${t.suscripcion.nombre_institucion}` : ''}`}
        accion={<Insignia tono={ESTADO_TICKET[t.estado].tono}>{ESTADO_TICKET[t.estado].texto}</Insignia>}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <ol className="flex flex-col gap-3">
            {t.mensajes.map((m) => {
              const mio = equipo ? m.es_equipo : !m.es_equipo
              return (
                <li key={m.id} className={unir('flex', mio ? 'justify-end' : 'justify-start')}>
                  <div className={unir('max-w-[85%] rounded-[8px] px-4 py-3', mio ? 'bg-primary-container' : 'border border-outline-variant bg-surface')}>
                    <p className="text-xs font-semibold text-on-surface-variant">
                      {m.es_equipo ? `${m.autor} · Kooaly` : m.autor} · {fechaHora(m.creado_en)}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-on-surface">{m.texto}</p>
                  </div>
                </li>
              )
            })}
          </ol>
          {fallo && <Aviso tono="error">{fallo}</Aviso>}
          {t.estado === 'cerrado' ? (
            <Aviso tono="info">Este ticket está cerrado. Si necesitas algo más, abre uno nuevo.</Aviso>
          ) : (
            <form onSubmit={responder} className="rounded-[9px] border border-outline-variant bg-surface p-4">
              <AreaTexto aria-label="Respuesta" placeholder={equipo ? `Responder a ${t.cliente.nombre}…` : 'Escribe tu mensaje…'} value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={5000} className="border-0 px-0 focus:ring-0" />
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-on-surface-variant">{equipo ? 'El cliente recibirá un correo con tu respuesta.' : 'Te avisaremos por correo cuando respondamos.'}</p>
                <Boton type="submit" cargando={enviando} icono={<Send size={16} />} disabled={!texto.trim()}>Enviar</Boton>
              </div>
            </form>
          )}
        </div>
        <div className="flex flex-col gap-5">
          {equipo ? (
            <Tarjeta titulo="Gestión">
              <div className="flex flex-col gap-4">
                <Selector etiqueta="Estado" value={t.estado} onChange={(e) => void cambiar({ estado: e.target.value })}>
                  {Object.entries(ESTADO_TICKET).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
                </Selector>
                <Selector etiqueta="Prioridad" value={t.prioridad} onChange={(e) => void cambiar({ prioridad: e.target.value })}>
                  {Object.entries(PRIORIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Selector>
                <Selector etiqueta="Responsable" value={t.asignado_a ?? ''} onChange={(e) => void cambiar({ asignadoA: e.target.value || null })}>
                  <option value="">Sin asignar</option>
                  {miembros.datos?.filter((m) => m.activo).map((m) => <option key={m.id} value={m.id}>{m.nombre}{m.id === usuario?.id ? ' (yo)' : ''}</option>)}
                </Selector>
              </div>
              <div className="mt-5 border-t border-outline-variant pt-4 text-sm">
                <p className="font-semibold">{t.cliente.nombre}</p>
                <p className="text-on-surface-variant">{t.cliente.email}</p>
                {t.cliente.telefono && <p className="text-on-surface-variant">{t.cliente.telefono}</p>}
                {t.suscripcion && (
                  <Link to={`/equipo/suscripciones/${t.suscripcion.id}`} className="mt-2 inline-block font-medium text-primary hover:underline">Ver suscripción</Link>
                )}
              </div>
            </Tarjeta>
          ) : (
            t.estado !== 'cerrado' && (
              <Tarjeta>
                <p className="text-sm text-text-secondary">¿Ya se resolvió tu consulta?</p>
                <Boton variante="secundario" className="mt-3 w-full" onClick={() => void cambiar({ estado: 'cerrado' })}>Cerrar ticket</Boton>
              </Tarjeta>
            )
          )}
        </div>
      </div>
    </>
  )
}
