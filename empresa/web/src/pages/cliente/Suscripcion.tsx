import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Building2, Check, CreditCard, Download, ExternalLink, Pencil, Receipt, Server, Ticket } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_COBRO, ESTADO_SUSCRIPCION, METODO_PAGO, NOMBRE_PLAN, NOMBRE_PORTAL, diasHasta, fecha, loginDelPortal, soles, textoDias } from '../../lib/formato'
import type { Facturacion, FormasPago, MetodoPago, Portal, Suscripcion } from '../../lib/tipos'
import { AreaTexto, Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Ficha, Insignia, Selector, Tarjeta, unir } from '../../components/ui'
import { Linea, Progreso } from '../../components/Seguimiento'
import PagoDialogo, { TextoTarjeta } from '../../components/PagoDialogo'

const ic = (I: typeof Receipt) => <I size={18} strokeWidth={2} className="text-on-surface-variant" />

export function TablaCobros({ s, acciones }: { s: Suscripcion; acciones?: (c: Suscripcion['cobros'][number]) => ReactNode }) {
  if (!s.cobros.length) return <p className="text-sm text-on-surface-variant">Sin cobros todavía.</p>
  return (
    <div className="-mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full min-w-[600px] text-sm">
        <thead>
          <tr className="border-b border-outline-variant bg-surface-container-low text-left text-xs text-on-surface-variant">
            <th className="px-5 py-2 font-medium sm:px-6">Concepto</th>
            <th className="px-3 py-2 font-medium">Vence</th>
            <th className="px-3 py-2 text-right font-medium">Monto</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-5 py-2 sm:px-6" />
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {s.cobros.map((c) => (
            <tr key={c.id}>
              <td className="px-5 py-3 sm:px-6">
                <p className="font-medium">{c.concepto}</p>
                <p className="text-xs text-on-surface-variant">
                  {c.periodo_inicio ? `${fecha(c.periodo_inicio)} – ${fecha(c.periodo_fin)}` : 'Periodo desde la entrega de los portales'}
                  {c.estado === 'pagado' && ` · ${METODO_PAGO[c.metodo ?? ''] ?? c.metodo}${c.referencia ? ` (${c.referencia})` : ''}`}
                </p>
                {c.estado === 'pendiente' && c.informado && (
                  <p className="text-xs font-medium text-text-secondary">
                    Por confirmar: {METODO_PAGO[c.informado.metodo]}, operación {c.informado.operacion}
                  </p>
                )}
              </td>
              <td className="px-3 py-3 whitespace-nowrap">{fecha(c.vence_en)}</td>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">{soles(c.monto)}</td>
              <td className="px-3 py-3">
                <Insignia tono={ESTADO_COBRO[c.estado].tono}>{c.estado === 'pagado' && c.pagado_en ? `Pagado el ${fecha(c.pagado_en)}` : ESTADO_COBRO[c.estado].texto}</Insignia>
              </td>
              <td className="px-5 py-3 text-right whitespace-nowrap sm:px-6">
                <div className="flex items-center justify-end gap-1">
                  {c.estado === 'pagado' && c.comprobante && (
                    <a
                      href={`/api/v1/facturas/${c.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      title="Descargar comprobante"
                      className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-outline-variant px-2.5 text-xs font-semibold hover:bg-surface-hover"
                    >
                      <Download size={14} strokeWidth={2.25} /> PDF
                    </a>
                  )}
                  {acciones?.(c)}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function PasosImplementacion({ s }: { s: Suscripcion }) {
  return (
    <ul className="flex flex-col gap-3">
      {s.pasos.map((p) => {
        const hecho = Boolean(s.implementacion[p.clave])
        return (
          <li key={p.clave} className="flex items-center gap-3 text-sm">
            <span className={unir('flex h-5 w-5 shrink-0 items-center justify-center rounded-full', hecho ? 'bg-on-surface text-white' : 'border-2 border-outline-variant')}>
              {hecho && <Check size={12} strokeWidth={3.5} />}
            </span>
            <span className={hecho ? 'text-on-surface' : 'text-on-surface-variant'}>{p.titulo}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Los datos con los que se emiten los comprobantes de esta institución. */
function EditarFacturacion({ s, onCerrar, onGuardado }: { s: Suscripcion; onCerrar: () => void; onGuardado: () => void }) {
  const [datos, setDatos] = useState<Facturacion>({ razonSocial: '', ruc: '', direccion: '', correo: '', ...s.facturacion })
  const [fallo, setFallo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setFallo(null)
    try {
      await api(`/suscripciones/${s.id}/facturacion`, 'PATCH', datos)
      onGuardado()
      onCerrar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(false)
    }
  }
  return (
    <Dialogo abierto titulo="Datos de facturación" onCerrar={onCerrar}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {fallo && <Aviso tono="error">{fallo}</Aviso>}
        <p className="text-sm text-text-secondary">Aparecen en los comprobantes de pago de {s.nombre_institucion}.</p>
        <Campo etiqueta="Razón social o nombre" value={datos.razonSocial ?? ''} onChange={(e) => setDatos({ ...datos, razonSocial: e.target.value })} required minLength={3} maxLength={200} />
        <Campo etiqueta="RUC" opcional inputMode="numeric" maxLength={11} value={datos.ruc ?? ''} onChange={(e) => setDatos({ ...datos, ruc: e.target.value.replace(/\D/g, '') })} />
        <Campo etiqueta="Dirección fiscal" opcional value={datos.direccion ?? ''} onChange={(e) => setDatos({ ...datos, direccion: e.target.value })} maxLength={250} />
        <Campo etiqueta="Correo para comprobantes" opcional type="email" value={datos.correo ?? ''} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} />
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={ocupado}>Guardar</Boton>
        </div>
      </form>
    </Dialogo>
  )
}

const MOTIVOS = ['El precio', 'Nos cambiamos a otro proveedor', 'Nos faltan funciones', 'Cierre o fusión de la institución', 'Fue difícil de usar', 'Otro motivo']

function CancelarSuscripcion({ s, onCerrar, onHecho }: { s: Suscripcion; onCerrar: () => void; onHecho: () => void }) {
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [detalle, setDetalle] = useState('')
  const [confirmo, setConfirmo] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const inmediata = s.estado !== 'activa'
  async function cancelar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setFallo(null)
    try {
      await api(`/suscripciones/${s.id}/cancelar`, 'POST', { motivo: detalle.trim() ? `${motivo}: ${detalle.trim()}` : motivo })
      onHecho()
      onCerrar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(false)
    }
  }
  return (
    <Dialogo abierto titulo="Cancelar suscripción" onCerrar={onCerrar}>
      <form onSubmit={cancelar} className="flex flex-col gap-4">
        {fallo && <Aviso tono="error">{fallo}</Aviso>}
        <Aviso tono="aviso" titulo={inmediata ? 'Se cancela ahora' : `Tus portales siguen activos hasta el ${fecha(s.vence_en)}`}>
          {inmediata
            ? 'No se generarán más cobros y se anulan los pendientes.'
            : 'Ya pagaste este periodo: lo aprovechas completo y después la suscripción no se renueva. Puedes reanudarla antes de esa fecha.'}
        </Aviso>
        <Selector etiqueta="¿Por qué cancelas?" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
          {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
        </Selector>
        <AreaTexto etiqueta="Cuéntanos más" opcional rows={3} value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={500} ayuda="Nos ayuda a mejorar Kooaly." />
        <label className="flex items-start gap-2.5 text-sm text-text-secondary">
          <input type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#111]" />
          <span>Entiendo que {inmediata ? 'la suscripción de' : 'al terminar el periodo dejarán de funcionar los portales de'} {s.nombre_institucion}{inmediata ? ' queda cancelada' : ''}.</span>
        </label>
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>Volver</Boton>
          <Boton type="submit" variante="peligro" disabled={!confirmo} cargando={ocupado}>Cancelar suscripción</Boton>
        </div>
      </form>
    </Dialogo>
  )
}

export default function SuscripcionPagina() {
  const { id } = useParams()
  const { datos: s, cargando, error, recargar } = useDatos<Suscripcion>(`/suscripciones/${id}`)
  const metodos = useDatos<MetodoPago[]>('/metodos-pago')
  const formas = useDatos<FormasPago>('/formas-pago')
  const [pagando, setPagando] = useState<Suscripcion['cobros'][number] | null>(null)
  const [dialogo, setDialogo] = useState<'facturacion' | 'cancelar' | null>(null)
  const [reanudando, setReanudando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  if (cargando && !s) return <Cargando />
  if (error || !s) return <Aviso tono="error">{error ?? 'No encontramos la suscripción'}</Aviso>

  const estado = ESTADO_SUSCRIPCION[s.estado]
  const pendiente = s.cobros.filter((c) => c.estado === 'pendiente').sort((a, b) => a.vence_en.localeCompare(b.vence_en))[0]
  const etapa = s.estado === 'pendiente_pago' ? 2 : s.estado === 'en_implementacion' ? 3 : 5
  const portales = (Object.keys(NOMBRE_PORTAL) as Portal[]).filter((p) => s.urls[p])
  const tarjeta = metodos.datos?.find((m) => m.predeterminado)
  const f = s.facturacion ?? {}

  async function reanudar() {
    setReanudando(true)
    setFallo(null)
    try {
      await api(`/suscripciones/${s!.id}/reanudar`, 'POST')
      recargar()
    } catch (e) {
      setFallo(mensajeAmable(e))
    } finally {
      setReanudando(false)
    }
  }

  return (
    <>
      <Encabezado
        volver={<Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Mis instituciones</Link>}
        titulo={s.nombre_institucion}
        descripcion={`Plan ${NOMBRE_PLAN[s.plan]} · ${soles(s.monto)} ${s.ciclo === 'anual' ? 'al año' : 'al mes'}`}
        accion={
          <>
            {s.urls.admin && (s.estado === 'activa' || s.estado === 'vencida') && (
              <a href={loginDelPortal(s.urls.admin)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-outline-variant px-4 text-sm font-semibold hover:bg-surface-hover">
                Ir al Portal <ArrowUpRight size={16} />
              </a>
            )}
            <Insignia tono={s.cancelar_al_vencer ? 'aviso' : estado.tono}>{s.cancelar_al_vencer ? 'Cancelación programada' : estado.texto}</Insignia>
          </>
        }
      />
      <div className="mb-6">
        <Progreso etapa={etapa} detenido={s.estado === 'vencida' || s.estado === 'suspendida' || s.estado === 'cancelada'} />
      </div>

      <div className="mb-6 flex flex-col gap-3">
        {fallo && <Aviso tono="error">{fallo}</Aviso>}
        {s.cancelar_al_vencer && s.vence_en && (
          <Aviso
            tono="aviso"
            titulo={`Tu suscripción termina el ${fecha(s.vence_en)}`}
            accion={<Boton variante="secundario" cargando={reanudando} onClick={() => void reanudar()}>Reanudar suscripción</Boton>}
          >
            Pediste cancelarla: los portales funcionan hasta esa fecha y no habrá más cobros.
          </Aviso>
        )}
        {s.estado === 'pendiente_pago' && <Aviso tono="info" titulo="Último paso: el pago">Apenas se confirme, empezamos a configurar tus portales. La puesta en marcha toma de 1 a 3 días hábiles.</Aviso>}
        {s.estado === 'vencida' && <Aviso tono="error" titulo="Tu pago está vencido">Ponte al día para evitar la suspensión del servicio.</Aviso>}
        {s.estado === 'suspendida' && <Aviso tono="error" titulo="Servicio suspendido">Escríbenos a soporte para reactivarlo.</Aviso>}
        {s.estado === 'cancelada' && <Aviso tono="aviso" titulo="Suscripción cancelada">{s.motivo_cancelacion ?? undefined}</Aviso>}
      </div>

      {pendiente && s.estado !== 'cancelada' && s.estado !== 'suspendida' && (
        <div className="mb-6 flex flex-col gap-4 rounded-[9px] border border-outline-variant bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-sm text-on-surface-variant">{pendiente.concepto}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{soles(pendiente.monto)}</p>
            <p className={unir('mt-1 text-sm font-medium', diasHasta(pendiente.vence_en) < 0 ? 'text-error' : 'text-text-secondary')}>
              Vence {textoDias(diasHasta(pendiente.vence_en))} · {fecha(pendiente.vence_en)}
            </p>
            {pendiente.informado && (
              <p className="mt-2 text-sm text-text-secondary">
                Estamos comprobando tu pago por {METODO_PAGO[pendiente.informado.metodo]} (operación {pendiente.informado.operacion}). No hace falta que pagues otra vez.
              </p>
            )}
          </div>
          <Boton variante={pendiente.informado ? 'secundario' : 'primario'} icono={<CreditCard size={16} />} className="h-11 shrink-0 px-6" onClick={() => setPagando(pendiente)}>{pendiente.informado ? 'Corregir o pagar de otra forma' : 'Pagar ahora'}</Boton>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-6">
          {s.estado === 'en_implementacion' && (
            <Tarjeta titulo="Configurando tus portales" icono={ic(Server)}>
              <p className="mb-5 text-sm text-text-secondary">Nuestro equipo está preparando el servidor, el dominio y los cuatro portales de tu institución. Te avisaremos por correo cuando estén listos.</p>
              <PasosImplementacion s={s} />
            </Tarjeta>
          )}
          {portales.length > 0 && s.estado !== 'en_implementacion' && (
            <Tarjeta titulo="Tus portales" icono={ic(Server)}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {portales.map((p) => (
                  <li key={p}>
                    <a href={s.urls[p]} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-[8px] border border-outline-variant px-4 py-3 hover:bg-surface-hover">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{NOMBRE_PORTAL[p]}</span>
                        <span className="block truncate text-xs text-on-surface-variant">{s.urls[p]!.replace(/^https?:\/\//, '')}</span>
                      </span>
                      <ExternalLink size={16} className="shrink-0 text-on-surface-variant" />
                    </a>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
          <Tarjeta titulo="Pagos" icono={ic(Receipt)}>
            <TablaCobros s={s} />
          </Tarjeta>
          <Tarjeta titulo="Historial">
            <Linea actividad={s.actividad} />
          </Tarjeta>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Tarjeta titulo="Detalle">
            <Ficha
              filas={[
                ['Plan', NOMBRE_PLAN[s.plan]],
                ['Monto', `${soles(s.monto)} ${s.ciclo === 'anual' ? 'al año' : 'al mes'}`],
                ['Dominio', s.dominio],
                ['En servicio desde', fecha(s.inicio)],
                [s.cancelar_al_vencer ? 'Activa hasta' : 'Pagado hasta', fecha(s.vence_en)],
              ]}
            />
          </Tarjeta>
          {(formas.datos?.guardarTarjeta || tarjeta) && <Tarjeta titulo="Método de pago" icono={ic(CreditCard)}>
            {tarjeta ? (
              <div className="flex items-center gap-3">
                <CreditCard size={20} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                <TextoTarjeta m={tarjeta} />
              </div>
            ) : (
              <p className="text-sm text-on-surface-variant">Sin tarjeta guardada.</p>
            )}
            <Link to="/facturacion" className="mt-4 inline-flex text-sm font-semibold underline decoration-on-surface/30 underline-offset-2 hover:decoration-on-surface">
              {tarjeta ? 'Administrar tarjetas' : 'Agregar una tarjeta'}
            </Link>
          </Tarjeta>}
          <Tarjeta
            titulo="Datos de facturación"
            icono={ic(Building2)}
            accion={
              s.estado !== 'cancelada' && (
                <button type="button" onClick={() => setDialogo('facturacion')} aria-label="Editar datos de facturación" className="rounded-[8px] p-1.5 text-on-surface-variant hover:bg-surface-hover hover:text-on-surface">
                  <Pencil size={16} strokeWidth={2} />
                </button>
              )
            }
          >
            <Ficha filas={[['Razón social', f.razonSocial], ['RUC', f.ruc], ['Dirección', f.direccion], ['Correo', f.correo]]} />
          </Tarjeta>
          <Link to={`/soporte?nuevo=1&suscripcion=${s.id}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] border border-outline-variant bg-surface px-4 text-sm font-semibold hover:bg-surface-hover">
            <Ticket size={16} /> ¿Necesitas ayuda?
          </Link>
          {s.estado !== 'cancelada' && !s.cancelar_al_vencer && (
            <div className="rounded-[9px] border border-outline-variant bg-surface p-5">
              <p className="text-sm font-semibold">Cancelar suscripción</p>
              <p className="mt-1 text-sm text-on-surface-variant">
                {s.estado === 'activa' ? 'El servicio sigue hasta el fin del periodo pagado y no se renueva.' : s.estado === 'en_implementacion' ? 'Durante la implementación, la cancelación se coordina con soporte.' : 'Se cancela al instante y se anulan los cobros pendientes.'}
              </p>
              {s.estado === 'en_implementacion' ? (
                <Link to={`/soporte?nuevo=1&suscripcion=${s.id}`} className="mt-4 inline-flex text-sm font-semibold text-error hover:underline">Escribir a soporte</Link>
              ) : (
                <Boton variante="secundario" className="mt-4 text-error" onClick={() => setDialogo('cancelar')}>Cancelar suscripción</Boton>
              )}
            </div>
          )}
        </div>
      </div>

      {pagando && (
        <PagoDialogo
          cobroId={pagando.id}
          monto={pagando.monto}
          concepto={pagando.concepto}
          abierto
          onCerrar={() => {
            setPagando(null)
            recargar()
          }}
          onPagado={recargar}
        />
      )}
      {dialogo === 'facturacion' && <EditarFacturacion s={s} onCerrar={() => setDialogo(null)} onGuardado={recargar} />}
      {dialogo === 'cancelar' && <CancelarSuscripcion s={s} onCerrar={() => setDialogo(null)} onHecho={recargar} />}
    </>
  )
}
