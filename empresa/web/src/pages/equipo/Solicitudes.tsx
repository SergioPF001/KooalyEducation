import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CircleCheck, ClipboardList, FileClock, Mail, MessageCircle, Phone, StickyNote, X } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_SOLICITUD, NOMBRE_PLAN, NOMBRE_TIPO, fecha, hace } from '../../lib/formato'
import type { EstadoSolicitud, Miembro, Plan, ResumenSolicitud, Solicitud } from '../../lib/tipos'
import { AreaTexto, Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Insignia, Metrica, Selector, Tarjeta, Vacio, unir } from '../../components/ui'
import { Linea } from '../../components/Seguimiento'
import ResumenDatos from '../../components/ResumenSolicitud'

const FILTROS: [EstadoSolicitud | '', string][] = [
  ['en_revision', 'Por revisar'],
  ['observada', 'Por corregir'],
  ['aprobada', 'Aprobadas'],
  ['rechazada', 'No aprobadas'],
  ['borrador', 'Borradores'],
  ['', 'Todas'],
]

export function Solicitudes() {
  const [parametros, setParametros] = useSearchParams()
  const filtro = (parametros.get('estado') ?? 'en_revision') as EstadoSolicitud | ''
  const { datos, cargando, error } = useDatos<ResumenSolicitud[]>(filtro ? `/solicitudes?estado=${filtro}` : '/solicitudes')
  const todas = useDatos<ResumenSolicitud[]>('/solicitudes?estado=todas').datos ?? []
  return (
    <>
      <Encabezado titulo="Solicitudes" descripcion="Instituciones que quieren contratar Kooaly." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Total de solicitudes" valor={todas.length} detalle="Registradas en el sistema" icono={<ClipboardList size={20} />} tono="violeta" />
        <Metrica titulo="Por revisar" valor={todas.filter(s => s.estado === 'en_revision').length} detalle="Pendientes de evaluación" icono={<FileClock size={20} />} tono="naranja" />
        <Metrica titulo="Por corregir" valor={todas.filter(s => s.estado === 'observada').length} detalle="Con observaciones enviadas" icono={<MessageCircle size={20} />} tono="azul" />
        <Metrica titulo="Aprobadas" valor={todas.filter(s => s.estado === 'aprobada').length} detalle="Listas para contratación" icono={<CircleCheck size={20} />} tono="rosa" />
      </div>
      <div className="mb-5 flex flex-wrap gap-2" aria-label="Filtrar solicitudes">
        {FILTROS.map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => setParametros(k === 'en_revision' ? {} : { estado: k || 'todas' })}
            className={unir('rounded-[8px] px-3.5 py-1.5 text-sm font-medium', filtro === k || (k === '' && parametros.get('estado') === 'todas') ? 'bg-on-surface text-white' : 'border border-outline-variant bg-surface text-text-secondary hover:bg-surface-hover')}
          >
            {v}
          </button>
        ))}
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={<ClipboardList size={28} strokeWidth={1.75} />} titulo="No hay solicitudes en esta vista" />
      ) : (
        <div className="overflow-x-auto rounded-[9px] border border-outline-variant bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-left text-xs text-on-surface-variant">
                <th className="px-5 py-3 font-medium">Institución</th>
                <th className="px-3 py-3 font-medium">Cliente</th>
                <th className="px-3 py-3 font-medium">Plan</th>
                <th className="px-3 py-3 font-medium">Asesor</th>
                <th className="px-3 py-3 font-medium">Enviada</th>
                <th className="px-5 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {datos.map((s) => (
                <tr key={s.id} className="group">
                  <td className="px-5 py-3">
                    <Link to={`/equipo/solicitudes/${s.id}`} className="font-semibold group-hover:text-primary">{s.nombre_institucion ?? 'Sin nombre aún'}</Link>
                    <p className="text-xs text-on-surface-variant">{s.tipo_institucion ? NOMBRE_TIPO[s.tipo_institucion] : '—'}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p>{s.cliente_nombre}</p>
                    <p className="text-xs text-on-surface-variant">{s.cliente_email}</p>
                  </td>
                  <td className="px-3 py-3">{s.plan_solicitado ? NOMBRE_PLAN[s.plan_solicitado] : '—'}</td>
                  <td className="px-3 py-3">{s.asesor_nombre ?? <span className="text-text-muted">Sin asignar</span>}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-on-surface-variant">{s.enviada_en ? hace(s.enviada_en) : '—'}</td>
                  <td className="px-5 py-3"><Insignia tono={ESTADO_SOLICITUD[s.estado].tono}>{ESTADO_SOLICITUD[s.estado].texto}</Insignia></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

type Accion = 'aprobar' | 'observar' | 'rechazar' | null

const soloDigitos = (t: string) => t.replace(/[^\d]/g, '')

export function SolicitudEquipo() {
  const { id } = useParams()
  const { datos: s, cargando, error, recargar } = useDatos<Solicitud>(`/solicitudes/${id}`)
  const miembros = useDatos<Miembro[]>('/equipo/miembros')
  const [accion, setAccion] = useState<Accion>(null)
  const [nota, setNota] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [condiciones, setCondiciones] = useState<{ plan: Plan; ciclo: 'mensual' | 'anual'; monto: string }>({ plan: 'mensual', ciclo: 'mensual', monto: '400' })
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  if (cargando && !s) return <Cargando />
  if (error || !s) return <Aviso tono="error">{error ?? 'No encontramos la solicitud'}</Aviso>

  const enRevision = s.estado === 'en_revision' || s.estado === 'observada'
  const contacto = s.datos.contacto
  const whatsapp = contacto?.telefono ? `https://wa.me/${soloDigitos(contacto.telefono).replace(/^9(\d{8})$/, '519$1')}` : null

  async function ejecutar(ruta: string, cuerpo: unknown, alTerminar?: () => void) {
    setOcupado(true)
    setFallo(null)
    try {
      await api(`/solicitudes/${id}/${ruta}`, 'POST', cuerpo)
      alTerminar?.()
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(false)
    }
  }

  function abrir(a: Accion) {
    setFallo(null)
    setMensaje('')
    if (a === 'aprobar') {
      const plan = s!.plan_solicitado ?? 'mensual'
      setCondiciones({ plan, ciclo: plan === 'anual' ? 'anual' : 'mensual', monto: plan === 'anual' ? '4000' : '400' })
    }
    setAccion(a)
  }

  function confirmar(e: FormEvent) {
    e.preventDefault()
    if (accion === 'aprobar') {
      void ejecutar('aprobar', { ...condiciones, monto: Number(condiciones.monto), mensaje: mensaje.trim() || undefined }, () => setAccion(null))
    } else if (accion) {
      void ejecutar(accion, { mensaje }, () => setAccion(null))
    }
  }

  return (
    <>
      <Encabezado
        volver={<Link to="/equipo/solicitudes" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Solicitudes</Link>}
        titulo={s.nombre_institucion ?? 'Solicitud sin nombre'}
        descripcion={`De ${s.cliente.nombre} · ${s.enviada_en ? `enviada ${hace(s.enviada_en)}` : 'aún no enviada'}`}
        accion={
          <>
            <Insignia tono={ESTADO_SOLICITUD[s.estado].tono}>{ESTADO_SOLICITUD[s.estado].texto}</Insignia>
          </>
        }
      />

      {fallo && !accion && <div className="mb-5"><Aviso tono="error">{fallo}</Aviso></div>}

      {enRevision && (
        <div className="mb-6 flex flex-col gap-3 rounded-[9px] border border-outline-variant bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-secondary">
            {s.estado === 'observada' ? 'Devuelta al cliente para que corrija datos. Puedes decidir igual si ya lo conversaron.' : 'Contacta al cliente, acuerda los términos y decide.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" icono={<X size={16} />} onClick={() => abrir('rechazar')}>No aprobar</Boton>
            <Boton variante="secundario" icono={<MessageCircle size={16} />} onClick={() => abrir('observar')}>Pedir corrección</Boton>
            <Boton icono={<Check size={16} />} onClick={() => abrir('aprobar')}>Aprobar</Boton>
          </div>
        </div>
      )}
      {s.suscripcion && (
        <div className="mb-6">
          <Aviso tono="exito" titulo="Solicitud aprobada" accion={<Link to={`/equipo/suscripciones/${s.suscripcion.id}`} className="inline-flex items-center gap-1 text-sm font-semibold hover:underline">Ver suscripción <ArrowRight size={14} /></Link>}>
            {s.mensaje_revision}
          </Aviso>
        </div>
      )}
      {s.estado === 'rechazada' && <div className="mb-6"><Aviso tono="error" titulo="No aprobada">{s.mensaje_revision}</Aviso></div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ResumenDatos datos={s.datos} />
        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Cliente">
            <p className="text-sm font-semibold">{s.cliente.nombre}</p>
            <p className="text-xs text-on-surface-variant">Cuenta creada el {fecha(s.cliente.creado_en)}</p>
            <div className="mt-4 flex flex-col gap-2 text-sm">
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-medium text-primary hover:underline">
                  <MessageCircle size={16} strokeWidth={2} /> WhatsApp {contacto?.telefono}
                </a>
              )}
              {contacto?.telefono && (
                <a href={`tel:${soloDigitos(contacto.telefono)}`} className="flex items-center gap-2 text-text-secondary hover:text-on-surface">
                  <Phone size={16} strokeWidth={2} /> Llamar
                </a>
              )}
              <a href={`mailto:${contacto?.correo ?? s.cliente.email}`} className="flex items-center gap-2 text-text-secondary hover:text-on-surface">
                <Mail size={16} strokeWidth={2} /> {contacto?.correo ?? s.cliente.email}
              </a>
            </div>
            <div className="mt-5 border-t border-outline-variant pt-4">
              <Selector etiqueta="Asesor a cargo" value={s.asesor_id ?? ''} disabled={ocupado} onChange={(e) => void ejecutar('asignar', { asesorId: e.target.value || null })}>
                <option value="">Sin asignar</option>
                {miembros.datos?.filter((m) => m.activo).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </Selector>
            </div>
          </Tarjeta>
          <Tarjeta titulo="Historial y notas">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (nota.trim()) void ejecutar('notas', { texto: nota }, () => setNota(''))
              }}
              className="mb-5 flex flex-col gap-2"
            >
              <AreaTexto aria-label="Nota interna" placeholder="Nota interna: llamada, acuerdos, próximos pasos…" value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={2000} />
              <Boton type="submit" variante="secundario" icono={<StickyNote size={16} />} disabled={!nota.trim()} cargando={ocupado && Boolean(nota)} className="self-end">Agregar nota</Boton>
            </form>
            <Linea actividad={s.actividad} equipo />
          </Tarjeta>
        </div>
      </div>

      <Dialogo
        abierto={accion !== null}
        titulo={accion === 'aprobar' ? 'Aprobar solicitud' : accion === 'observar' ? 'Pedir corrección al cliente' : 'No aprobar la solicitud'}
        onCerrar={() => setAccion(null)}
      >
        <form onSubmit={confirmar} className="flex flex-col gap-4">
          {fallo && <Aviso tono="error">{fallo}</Aviso>}
          {accion === 'aprobar' && (
            <>
              <p className="text-sm text-text-secondary">Se crea la suscripción y su primer cobro (vence en 7 días). El cliente recibe un correo para pagar.</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Selector etiqueta="Plan" value={condiciones.plan} onChange={(e) => setCondiciones({ ...condiciones, plan: e.target.value as Plan })}>
                  <option value="mensual">Mensual</option>
                  <option value="anual">Anual</option>
                  <option value="personalizado">Personalizado</option>
                </Selector>
                <Selector etiqueta="Cobro" value={condiciones.ciclo} onChange={(e) => setCondiciones({ ...condiciones, ciclo: e.target.value as 'mensual' | 'anual' })}>
                  <option value="mensual">Mensual</option>
                  <option value="anual">Anual</option>
                </Selector>
                <Campo etiqueta="Monto (S/)" type="number" min={1} step="0.01" value={condiciones.monto} onChange={(e) => setCondiciones({ ...condiciones, monto: e.target.value })} required />
              </div>
              <AreaTexto etiqueta="Mensaje para el cliente" opcional rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={1000} placeholder="Gracias por la conversación de hoy…" />
            </>
          )}
          {accion === 'observar' && (
            <AreaTexto etiqueta="¿Qué debe corregir o completar?" rows={4} value={mensaje} onChange={(e) => setMensaje(e.target.value)} required minLength={3} maxLength={2000} ayuda="El cliente lo verá en su panel y por correo." />
          )}
          {accion === 'rechazar' && (
            <AreaTexto etiqueta="Motivo" rows={4} value={mensaje} onChange={(e) => setMensaje(e.target.value)} required minLength={3} maxLength={2000} ayuda="El cliente lo verá en su panel y por correo." />
          )}
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setAccion(null)}>Cancelar</Boton>
            <Boton type="submit" variante={accion === 'rechazar' ? 'peligro' : 'primario'} cargando={ocupado}>
              {accion === 'aprobar' ? 'Aprobar y crear suscripción' : accion === 'observar' ? 'Enviar al cliente' : 'No aprobar'}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </>
  )
}
