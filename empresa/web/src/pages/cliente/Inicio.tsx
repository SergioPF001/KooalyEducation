import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, ChevronRight, CreditCard, Ticket, MessageCircle, Plus, Receipt, UserRound } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useSesion } from '../../lib/sesion'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_SOLICITUD, ESTADO_SUSCRIPCION, NOMBRE_PLAN, NOMBRE_TIPO, diasHasta, etapaDe, fecha, soles, textoDias } from '../../lib/formato'
import type { ResumenSolicitud, ResumenSuscripcion, ResumenTicket } from '../../lib/tipos'
import { Aviso, Boton, Cargando, Encabezado, Insignia, Metrica, Tarjeta, Vacio, unir } from '../../components/ui'
import { Progreso } from '../../components/Seguimiento'

/** Qué toca hacer ahora con cada institución, en una frase y un botón. */
function siguientePaso(s: ResumenSolicitud, sus?: ResumenSuscripcion) {
  if (sus) {
    if (sus.estado === 'pendiente_pago') return { texto: `Tu solicitud fue aprobada. Paga ${soles(sus.cobro_pendiente_monto)} para empezar la configuración.`, boton: 'Pagar suscripción', a: `/suscripciones/${sus.id}`, destacado: true }
    if (sus.estado === 'en_implementacion') return { texto: 'Pago recibido. Estamos configurando tus portales (1 a 3 días hábiles).', boton: 'Ver avance', a: `/suscripciones/${sus.id}` }
    if (sus.estado === 'vencida') return { texto: 'Tienes un pago vencido. Ponte al día para evitar la suspensión.', boton: 'Pagar ahora', a: `/suscripciones/${sus.id}`, destacado: true }
    if (sus.cobro_pendiente_id && sus.cobro_pendiente_vence) {
      return { texto: `Próximo pago de ${soles(sus.cobro_pendiente_monto)} ${textoDias(diasHasta(sus.cobro_pendiente_vence))} (${fecha(sus.cobro_pendiente_vence)}).`, boton: 'Pagar', a: `/suscripciones/${sus.id}`, destacado: true }
    }
    return { texto: sus.vence_en ? `Servicio al día hasta el ${fecha(sus.vence_en)}.` : ESTADO_SUSCRIPCION[sus.estado].texto, boton: 'Ver suscripción', a: `/suscripciones/${sus.id}` }
  }
  switch (s.estado) {
    case 'borrador':
      return { texto: 'Completa el formulario y envíalo a revisión.', boton: 'Continuar solicitud', a: `/solicitudes/${s.id}`, destacado: true }
    case 'observada':
      return { texto: 'Tu asesor pidió corregir o completar algunos datos.', boton: 'Corregir solicitud', a: `/solicitudes/${s.id}`, destacado: true }
    case 'en_revision':
      return { texto: 'Un asesor revisará tu solicitud y te contactará para acordar los detalles.', boton: 'Ver estado', a: `/solicitudes/${s.id}` }
    case 'rechazada':
      return { texto: 'No pudimos aprobar esta solicitud.', boton: 'Ver detalle', a: `/solicitudes/${s.id}` }
    default:
      return { texto: 'Solicitud aprobada.', boton: 'Ver solicitud', a: `/solicitudes/${s.id}` }
  }
}

const TILE = 'flex h-10 items-center gap-3 rounded-[7px] border border-outline-variant bg-surface px-3 text-left text-sm font-medium transition-colors hover:border-border-hover hover:bg-surface-container-low'

/** Un acceso directo de «Consulta y gestiona»: glifo gris, texto y, si hay, un contador. */
function Acceso({ icono, texto, cuenta, a, onClick, ocupado }: { icono: ReactNode; texto: string; cuenta?: number; a?: string; onClick?: () => void; ocupado?: boolean }) {
  const contenido = (
    <>
      <span className="shrink-0 text-on-surface-variant">{icono}</span>
      <span className="min-w-0 flex-1 truncate">{texto}</span>
      {cuenta ? <span className="flex h-5 min-w-5 items-center justify-center rounded-[6px] bg-on-surface px-1.5 text-[11px] font-bold text-white">{cuenta}</span> : null}
    </>
  )
  return a ? (
    <Link to={a} className={TILE}>{contenido}</Link>
  ) : (
    <button type="button" onClick={onClick} disabled={ocupado} className={unir(TILE, 'disabled:opacity-60')}>{contenido}</button>
  )
}

export default function Inicio() {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const solicitudes = useDatos<ResumenSolicitud[]>('/solicitudes')
  const suscripciones = useDatos<ResumenSuscripcion[]>('/suscripciones')
  const tickets = useDatos<ResumenTicket[]>('/tickets?abiertos=1')
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function nueva() {
    setCreando(true)
    try {
      const { id } = await api<{ id: string }>('/solicitudes', 'POST')
      navegar(`/solicitudes/${id}`)
    } catch (e) {
      setError(mensajeAmable(e))
      setCreando(false)
    }
  }

  const cargando = solicitudes.cargando || suscripciones.cargando
  const lista = solicitudes.datos ?? []
  const subs = suscripciones.datos ?? []
  const pagos = subs
    .filter((s) => s.cobro_pendiente_id && s.cobro_pendiente_vence && s.estado !== 'cancelada' && s.estado !== 'suspendida')
    .sort((a, b) => a.cobro_pendiente_vence!.localeCompare(b.cobro_pendiente_vence!))
  const abiertos = tickets.datos?.length ?? 0

  return (
    <>
      <Encabezado titulo="Resumen" descripcion={`Hola, ${usuario?.nombre.split(' ')[0]}. Sigue la contratación y el servicio de cada institución.`} />
      {(error || solicitudes.error || suscripciones.error) && (
        <div className="mb-5">
          <Aviso tono="error">{error ?? solicitudes.error ?? suscripciones.error}</Aviso>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Solicitudes" valor={lista.length} detalle="Instituciones en seguimiento" icono={<Building2 size={20} />} tono="violeta" />
        <Metrica titulo="Suscripciones activas" valor={subs.filter(s => s.estado === 'activa').length} detalle="Con portales disponibles" icono={<CreditCard size={20} />} tono="azul" />
        <Metrica titulo="Pagos pendientes" valor={pagos.length} detalle="Por atender" icono={<Receipt size={20} />} tono="naranja" a={pagos[0] ? `/suscripciones/${pagos[0].id}` : undefined} />
        <Metrica titulo="Tickets abiertos" valor={abiertos} detalle="Conversaciones de soporte" icono={<Ticket size={20} />} tono="rosa" a="/soporte" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Tarjeta titulo="Tus instituciones" icono={<Building2 size={18} className="text-on-surface-variant" />} accion={<Boton icono={<Plus size={16} />} cargando={creando} onClick={() => void nueva()}><span className="sm:hidden">Nueva</span><span className="hidden sm:inline">Nueva solicitud</span></Boton>}>
          {cargando ? (
            <Cargando />
          ) : lista.length === 0 ? (
            <Vacio
              icono={<Building2 size={28} strokeWidth={1.75} />}
              titulo="Empecemos con tu institución"
              texto="Completa una solicitud con los datos de tu institución. Un asesor la revisará y te contactará por WhatsApp o correo para resolver tus dudas y acordar el servicio."
              accion={<Boton onClick={() => void nueva()} cargando={creando} icono={<ArrowRight size={16} />}>Completar solicitud</Boton>}
            />
          ) : (
            <ul className="divide-y divide-outline-variant">
              {lista.map((s) => {
                const sus = subs.find((x) => x.id === s.suscripcion_id)
                const paso = siguientePaso(s, sus)
                const estado = sus ? ESTADO_SUSCRIPCION[sus.estado] : ESTADO_SOLICITUD[s.estado]
                return (
                  <li key={s.id} className="py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold">{s.nombre_institucion ?? 'Solicitud sin completar'}</h2>
                        <p className="mt-0.5 text-sm text-on-surface-variant">
                          {s.tipo_institucion ? NOMBRE_TIPO[s.tipo_institucion] : 'Institución'}
                          {sus && ` · Plan ${NOMBRE_PLAN[sus.plan]}`}
                        </p>
                      </div>
                      <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                    </div>
                    <div className="mt-5">
                      <Progreso etapa={etapaDe(s.estado, sus?.estado)} detenido={s.estado === 'rechazada' || sus?.estado === 'vencida' || sus?.estado === 'suspendida'} />
                    </div>
                    <div className="mt-5 flex flex-col gap-3 border-t border-outline-variant pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-text-secondary">{paso.texto}</p>
                      <Link
                        to={paso.a}
                        className={unir(
                          'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] px-3 text-sm font-medium transition-colors',
                          paso.destacado ? 'bg-action text-on-action hover:bg-action-hover' : 'border border-outline-variant hover:bg-surface-hover',
                        )}
                      >
                        {paso.boton}
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Tarjeta>

        <aside className="flex flex-col gap-5">
          <Tarjeta titulo="Próximos pagos" icono={<Receipt size={18} className="text-on-surface-variant" />}>
            {pagos.length === 0 ? (
              <p className="text-sm text-on-surface-variant">No tienes pagos pendientes.</p>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {pagos.map((p) => {
                  const dias = diasHasta(p.cobro_pendiente_vence!)
                  return (
                    <li key={p.id}>
                      <Link to={`/suscripciones/${p.id}`} className="flex items-center gap-3 rounded-[8px] px-2 py-2.5 hover:bg-surface-hover">
                        <Receipt size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{p.nombre_institucion}</span>
                          <span className={unir('block text-xs', dias < 0 ? 'font-medium text-error' : 'text-on-surface-variant')}>Vence {textoDias(dias)}</span>
                        </span>
                        <span className="text-sm font-semibold">{soles(p.cobro_pendiente_monto)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </Tarjeta>
          <Tarjeta titulo="Accesos rápidos" icono={<Plus size={18} className="text-on-surface-variant" />}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
              <Acceso icono={<Plus size={17} />} texto="Nueva solicitud" onClick={() => void nueva()} ocupado={creando} />
              <Acceso icono={<Receipt size={17} />} texto="Pagos pendientes" cuenta={pagos.length} a={pagos[0] ? `/suscripciones/${pagos[0].id}` : '/facturacion'} />
              <Acceso icono={<Ticket size={17} />} texto="Soporte" cuenta={abiertos} a="/soporte" />
              <Acceso icono={<UserRound size={17} />} texto="Mi cuenta" a="/cuenta" />
            </div>
          </Tarjeta>
          <Tarjeta titulo="¿Necesitas ayuda?" icono={<MessageCircle size={18} className="text-on-surface-variant" />}>
            <ul className="-mx-2 flex flex-col">
              <li>
                <Link to="/soporte?nuevo=1" className="flex items-center gap-3 rounded-[8px] px-2 py-2.5 text-sm hover:bg-surface-hover">
                  <Ticket size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                  <span className="flex-1">Abrir un ticket de soporte</span>
                  <ChevronRight size={16} className="text-on-surface-variant" />
                </Link>
              </li>
              <li>
                <a
                  href={`https://wa.me/51955248473?text=${encodeURIComponent('Hola, tengo una consulta sobre mi cuenta de Kooaly.')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-[8px] px-2 py-2.5 text-sm hover:bg-surface-hover"
                >
                  <MessageCircle size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                  <span className="flex-1">Escribir por WhatsApp</span>
                  <ChevronRight size={16} className="text-on-surface-variant" />
                </a>
              </li>
            </ul>
          </Tarjeta>
        </aside>
      </div>
    </>
  )
}
