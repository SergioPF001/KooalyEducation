import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BellRing, CircleCheck, CreditCard, Globe, Pause, Play, Receipt, Rocket, Server, Wallet, XCircle } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_SUSCRIPCION, NOMBRE_PLAN, NOMBRE_PORTAL, fecha, fechaHora, diasHasta, soles, textoDias } from '../../lib/formato'
import type { EstadoSuscripcion, Portal, ResumenSuscripcion, Suscripcion } from '../../lib/tipos'
import { AreaTexto, Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Ficha, Insignia, Metrica, Selector, Tarjeta, Vacio, unir } from '../../components/ui'
import { Linea } from '../../components/Seguimiento'
import { TablaCobros } from '../cliente/Suscripcion'
import { describirAviso } from './Ajustes'

const FILTROS: [EstadoSuscripcion | '', string][] = [
  ['', 'Todas'],
  ['pendiente_pago', 'Por pagar'],
  ['en_implementacion', 'En implementación'],
  ['activa', 'Activas'],
  ['vencida', 'Vencidas'],
  ['suspendida', 'Suspendidas'],
  ['cancelada', 'Canceladas'],
]

export function Suscripciones() {
  const [parametros, setParametros] = useSearchParams()
  const filtro = (parametros.get('estado') ?? '') as EstadoSuscripcion | ''
  const { datos, cargando, error } = useDatos<ResumenSuscripcion[]>(filtro ? `/suscripciones?estado=${filtro}` : '/suscripciones')
  const { datos: listadoCompleto } = useDatos<ResumenSuscripcion[]>(filtro ? '/suscripciones' : null)
  const todas = (filtro ? listadoCompleto : datos) ?? []
  return (
    <>
      <Encabezado titulo="Suscripciones" descripcion="Instituciones contratadas, su implementación y sus pagos." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Total de suscripciones" valor={todas.length} detalle="Planes registrados" icono={<CreditCard size={20} />} tono="violeta" />
        <Metrica titulo="Activas" valor={todas.filter(s => s.estado === 'activa').length} detalle="Con portales entregados" icono={<CircleCheck size={20} />} tono="azul" />
        <Metrica titulo="En implementación" valor={todas.filter(s => s.estado === 'en_implementacion').length} detalle="Configuración en curso" icono={<Server size={20} />} tono="naranja" />
        <Metrica titulo="Por pagar" valor={todas.filter(s => s.estado === 'pendiente_pago').length} detalle="Esperando primer pago" icono={<Wallet size={20} />} tono="rosa" />
      </div>
      <div className="mb-5 flex flex-wrap gap-2" aria-label="Filtrar suscripciones">
        {FILTROS.map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => setParametros(k ? { estado: k } : {})}
            className={unir('rounded-[8px] px-3.5 py-1.5 text-sm font-medium', filtro === k ? 'bg-on-surface text-white' : 'border border-outline-variant bg-surface text-text-secondary hover:bg-surface-hover')}
          >
            {v}
          </button>
        ))}
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={<CreditCard size={28} strokeWidth={1.75} />} titulo="No hay suscripciones en esta vista" texto="Aparecen al aprobar una solicitud." />
      ) : (
        <div className="overflow-x-auto rounded-[9px] border border-outline-variant bg-surface">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-left text-xs text-on-surface-variant">
                <th className="px-5 py-3 font-medium">Institución</th>
                <th className="px-3 py-3 font-medium">Plan</th>
                <th className="px-3 py-3 font-medium">Pagado hasta</th>
                <th className="px-3 py-3 font-medium">Próximo cobro</th>
                <th className="px-5 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {datos.map((s) => (
                <tr key={s.id} className="group">
                  <td className="px-5 py-3">
                    <Link to={`/equipo/suscripciones/${s.id}`} className="font-semibold group-hover:text-primary">{s.nombre_institucion}</Link>
                    <p className="text-xs text-on-surface-variant">{s.cliente_nombre} · {s.cliente_email}</p>
                  </td>
                  <td className="px-3 py-3">
                    {NOMBRE_PLAN[s.plan]}
                    <p className="text-xs text-on-surface-variant">{soles(s.monto)} / {s.ciclo === 'anual' ? 'año' : 'mes'}</p>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{fecha(s.vence_en)}</td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {s.cobro_pendiente_vence ? (
                      <>
                        {soles(s.cobro_pendiente_monto)}
                        <p className={unir('text-xs', diasHasta(s.cobro_pendiente_vence) < 0 ? 'font-medium text-error' : 'text-on-surface-variant')}>vence {textoDias(diasHasta(s.cobro_pendiente_vence))}</p>
                      </>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3"><Insignia tono={ESTADO_SUSCRIPCION[s.estado].tono}>{ESTADO_SUSCRIPCION[s.estado].texto}</Insignia></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

type Modal = { tipo: 'pago'; cobroId: string } | { tipo: 'anular'; cobroId: string } | { tipo: 'estado'; estado: 'suspendida' | 'cancelada' | 'activa' } | null

export function SuscripcionEquipo() {
  const { id } = useParams()
  const { datos: s, cargando, error, recargar } = useDatos<Suscripcion>(`/suscripciones/${id}`)
  const [impl, setImpl] = useState<{ pasos: Record<string, boolean>; dominio: string; urls: Partial<Record<Portal, string>> }>({ pasos: {}, dominio: '', urls: {} })
  const [dialogo, setDialogo] = useState<Modal>(null)
  const [texto, setTexto] = useState('')
  const [metodo, setMetodo] = useState('transferencia')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    if (s) setImpl({ pasos: { ...s.implementacion }, dominio: s.dominio ?? '', urls: { ...s.urls } })
  }, [s])

  if (cargando && !s) return <Cargando />
  if (error || !s) return <Aviso tono="error">{error ?? 'No encontramos la suscripción'}</Aviso>

  async function hacer(clave: string, metodoHttp: 'POST' | 'PATCH', ruta: string, cuerpo?: unknown, exito?: string) {
    setOcupado(clave)
    setFallo(null)
    setAviso(null)
    try {
      await api(ruta, metodoHttp, cuerpo)
      setDialogo(null)
      setTexto('')
      if (exito) setAviso(exito)
      recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setOcupado(null)
    }
  }

  const sugerencia = (p: Portal) => (impl.dominio ? `https://${p === 'admin' ? 'admin' : p}.${impl.dominio}` : '')
  const cambiosImpl =
    JSON.stringify({ p: impl.pasos, d: impl.dominio, u: impl.urls }) !== JSON.stringify({ p: s.implementacion, d: s.dominio ?? '', u: s.urls })
  const editable = s.estado !== 'cancelada'

  function confirmarDialogo(e: FormEvent) {
    e.preventDefault()
    if (!dialogo) return
    if (dialogo.tipo === 'pago') void hacer('dialogo', 'POST', `/cobros/${dialogo.cobroId}/pago-manual`, { metodo, referencia: texto.trim() || undefined }, 'Pago registrado.')
    if (dialogo.tipo === 'anular') void hacer('dialogo', 'POST', `/cobros/${dialogo.cobroId}/anular`, { motivo: texto }, 'Cobro anulado.')
    if (dialogo.tipo === 'estado') void hacer('dialogo', 'POST', `/suscripciones/${s!.id}/estado`, { estado: dialogo.estado, motivo: texto.trim() || undefined }, 'Estado actualizado.')
  }

  return (
    <>
      <Encabezado
        volver={<Link to="/equipo/suscripciones" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Suscripciones</Link>}
        titulo={s.nombre_institucion}
        descripcion={<>Plan {NOMBRE_PLAN[s.plan]} · {soles(s.monto)} {s.ciclo === 'anual' ? 'al año' : 'al mes'} · <Link to={`/equipo/solicitudes/${s.solicitud_id}`} className="font-medium text-primary hover:underline">ver solicitud</Link></>}
        accion={<Insignia tono={ESTADO_SUSCRIPCION[s.estado].tono}>{ESTADO_SUSCRIPCION[s.estado].texto}</Insignia>}
      />
      <div className="mb-5 flex flex-col gap-3">
        {fallo && !dialogo && <Aviso tono="error">{fallo}</Aviso>}
        {aviso && <Aviso tono="exito">{aviso}</Aviso>}
        {s.cancelar_al_vencer && (
          <Aviso tono="aviso" titulo={`El cliente programó la cancelación para el ${fecha(s.vence_en)}`}>
            {s.motivo_cancelacion}
          </Aviso>
        )}
        {s.estado === 'cancelada' && s.motivo_cancelacion && <Aviso tono="aviso" titulo="Motivo de la cancelación">{s.motivo_cancelacion}</Aviso>}
        {s.cobros.some((c) => c.estado === 'pendiente' && c.informado) && <Aviso tono="aviso" titulo="El cliente informó un pago">Comprueba en tu cuenta que el dinero llegó con ese número de operación y confírmalo en la tabla de cobros.</Aviso>}
        {s.estado === 'pendiente_pago' && !s.cobros.some((c) => c.informado) && <Aviso tono="info">Esperando el primer pago del cliente. Si pagó por transferencia u otro medio, regístralo en la tabla de cobros.</Aviso>}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Tarjeta
            titulo="Implementación"
            icono={<Server size={18} strokeWidth={2} className="text-on-surface-variant" />}
            accion={
              s.estado === 'en_implementacion' && (
                <Boton icono={<Rocket size={16} />} cargando={ocupado === 'activar'} disabled={cambiosImpl} title={cambiosImpl ? 'Guarda los cambios primero' : undefined} onClick={() => void hacer('activar', 'POST', `/suscripciones/${s.id}/activar`, undefined, 'Portales entregados: el cliente recibió las direcciones por correo.')}>
                  Entregar portales
                </Boton>
              )
            }
          >
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="mb-3 text-sm font-medium">Pasos</p>
                <ul className="flex flex-col gap-2.5">
                  {s.pasos.map((p) => (
                    <li key={p.clave}>
                      <label className="flex cursor-pointer items-center gap-3 text-sm">
                        <input type="checkbox" disabled={!editable} checked={Boolean(impl.pasos[p.clave])} onChange={(e) => setImpl({ ...impl, pasos: { ...impl.pasos, [p.clave]: e.target.checked } })} className="h-4 w-4 accent-[#111]" />
                        {p.titulo}
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-on-surface-variant">Cada paso marcado aparece en el historial del cliente.</p>
              </div>
              <div className="flex flex-col gap-3">
                <Campo etiqueta="Dominio" value={impl.dominio} disabled={!editable} onChange={(e) => setImpl({ ...impl, dominio: e.target.value.trim().toLowerCase() })} placeholder="micolegio.edu.pe" />
                {(Object.keys(NOMBRE_PORTAL) as Portal[]).map((p) => (
                  <Campo
                    key={p}
                    etiqueta={NOMBRE_PORTAL[p]}
                    type="url"
                    disabled={!editable}
                    value={impl.urls[p] ?? ''}
                    onChange={(e) => setImpl({ ...impl, urls: { ...impl.urls, [p]: e.target.value.trim() } })}
                    placeholder={sugerencia(p) || 'https://…'}
                    onFocus={() => !impl.urls[p] && sugerencia(p) && setImpl({ ...impl, urls: { ...impl.urls, [p]: sugerencia(p) } })}
                  />
                ))}
              </div>
            </div>
            {editable && (
              <div className="mt-5 flex justify-end border-t border-outline-variant pt-4">
                <Boton variante="secundario" disabled={!cambiosImpl} cargando={ocupado === 'impl'} onClick={() => void hacer('impl', 'PATCH', `/suscripciones/${s.id}/implementacion`, impl, 'Implementación guardada.')}>
                  Guardar cambios
                </Boton>
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo="Cobros" icono={<Receipt size={18} strokeWidth={2} className="text-on-surface-variant" />}>
            <TablaCobros
              s={s}
              acciones={(c) =>
                c.estado === 'pendiente' && (
                  <div className="flex justify-end gap-1">
                    <button type="button" title="Enviar recordatorio ahora" aria-label="Enviar recordatorio" onClick={() => void hacer(`rec${c.id}`, 'POST', `/recordatorios/cobros/${c.id}`, undefined, 'Recordatorio enviado.')} className="rounded-[8px] p-2 text-on-surface-variant hover:bg-surface-hover hover:text-on-surface">
                      <BellRing size={16} strokeWidth={2} />
                    </button>
                    <button type="button" title={c.informado ? 'Confirmar el pago informado' : 'Registrar pago manual'} aria-label={c.informado ? 'Confirmar el pago informado' : 'Registrar pago manual'} onClick={() => { setTexto(c.informado?.operacion ?? ''); setMetodo(c.informado?.metodo ?? 'transferencia'); setDialogo({ tipo: 'pago', cobroId: c.id }) }} className="rounded-[8px] p-2 text-on-surface-variant hover:bg-surface-hover hover:text-on-surface">
                      <CreditCard size={16} strokeWidth={2} />
                    </button>
                    <button type="button" title="Anular cobro" aria-label="Anular cobro" onClick={() => { setTexto(''); setDialogo({ tipo: 'anular', cobroId: c.id }) }} className="rounded-[8px] p-2 text-on-surface-variant hover:bg-surface-hover hover:text-error">
                      <XCircle size={16} strokeWidth={2} />
                    </button>
                  </div>
                )
              }
            />
          </Tarjeta>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Tarjeta titulo="Detalle">
            <Ficha
              filas={[
                ['Cliente', <>{s.cliente.nombre}<span className="block text-xs font-normal break-all text-on-surface-variant">{s.cliente.email}{s.cliente.telefono && ` · ${s.cliente.telefono}`}</span></>],
                ['En servicio desde', fecha(s.inicio)],
                ['Pagado hasta', fecha(s.vence_en)],
                ['Dominio', s.dominio],
                ['Facturar a', s.facturacion?.razonSocial ? `${s.facturacion.razonSocial}${s.facturacion.ruc ? ` · RUC ${s.facturacion.ruc}` : ''}` : null],
              ]}
            />
            {s.estado !== 'cancelada' && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-outline-variant pt-4">
                {(s.estado === 'suspendida' || s.estado === 'vencida') && (
                  <Boton variante="secundario" icono={<Play size={16} />} onClick={() => { setTexto(''); setDialogo({ tipo: 'estado', estado: 'activa' }) }}>Reactivar</Boton>
                )}
                {(s.estado === 'activa' || s.estado === 'vencida') && (
                  <Boton variante="secundario" icono={<Pause size={16} />} onClick={() => { setTexto(''); setDialogo({ tipo: 'estado', estado: 'suspendida' }) }}>Suspender</Boton>
                )}
                <Boton variante="fantasma" className="text-error" onClick={() => { setTexto(''); setDialogo({ tipo: 'estado', estado: 'cancelada' }) }}>Cancelar suscripción</Boton>
              </div>
            )}
          </Tarjeta>
          {s.recordatorios.length > 0 && (
            <Tarjeta titulo="Recordatorios enviados" icono={<BellRing size={18} strokeWidth={2} className="text-on-surface-variant" />}>
              <ul className="flex flex-col gap-2 text-sm">
                {s.recordatorios.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex justify-between gap-3">
                    <span className="text-text-secondary">{describirAviso(r.manual ? 'manual' : r.tipo)}</span>
                    <span className="text-on-surface-variant">{fechaHora(r.enviado_en)}</span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
          <Tarjeta titulo="Historial" icono={<Globe size={18} strokeWidth={2} className="text-on-surface-variant" />}>
            <Linea actividad={s.actividad} equipo />
          </Tarjeta>
        </div>
      </div>

      <Dialogo
        abierto={dialogo !== null}
        titulo={dialogo?.tipo === 'pago' ? 'Registrar pago manual' : dialogo?.tipo === 'anular' ? 'Anular cobro' : dialogo?.tipo === 'estado' ? (dialogo.estado === 'activa' ? 'Reactivar servicio' : dialogo.estado === 'suspendida' ? 'Suspender servicio' : 'Cancelar suscripción') : ''}
        onCerrar={() => setDialogo(null)}
      >
        <form onSubmit={confirmarDialogo} className="flex flex-col gap-4">
          {fallo && <Aviso tono="error">{fallo}</Aviso>}
          {dialogo?.tipo === 'pago' && (
            <>
              <p className="text-sm text-text-secondary">Para pagos que llegaron fuera de la pasarela. El cliente recibe la confirmación por correo.</p>
              <Selector etiqueta="Medio" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                <option value="transferencia">Transferencia</option>
                <option value="deposito">Depósito</option>
                <option value="yape">Yape</option>
                <option value="plin">Plin</option>
                <option value="efectivo">Efectivo</option>
                <option value="otro">Otro</option>
              </Selector>
              <Campo etiqueta="N.º de operación" opcional value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={120} />
            </>
          )}
          {dialogo?.tipo === 'anular' && <AreaTexto etiqueta="Motivo" value={texto} onChange={(e) => setTexto(e.target.value)} required minLength={3} maxLength={500} rows={3} />}
          {dialogo?.tipo === 'estado' && (
            <>
              {dialogo.estado === 'cancelada' && <Aviso tono="aviso">Se anulan los cobros pendientes y la suscripción no se puede reactivar.</Aviso>}
              <AreaTexto etiqueta="Motivo" opcional value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} rows={3} ayuda="El cliente lo verá en su historial." />
            </>
          )}
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setDialogo(null)}>Volver</Boton>
            <Boton type="submit" variante={dialogo?.tipo === 'anular' || (dialogo?.tipo === 'estado' && dialogo.estado !== 'activa') ? 'peligro' : 'primario'} cargando={ocupado === 'dialogo'}>
              Confirmar
            </Boton>
          </div>
        </form>
      </Dialogo>
    </>
  )
}
