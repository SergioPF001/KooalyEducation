import { Link } from 'react-router-dom'
import { AlarmClock, ArrowRight, Server } from 'lucide-react'
import { useDatos } from '../../lib/usarDatos'
import { fechaHora, soles, textoDias } from '../../lib/formato'
import type { EstadoSuscripcion } from '../../lib/tipos'
import { Aviso, Cargando, Encabezado, Tarjeta, unir } from '../../components/ui'

interface Resumen {
  conteos: Record<string, number>
  ingresos: { mes: number; mes_anterior: number; mensual_recurrente: number }
  porVencer: { id: string; concepto: string; monto: number; vence_en: string; dias: number; suscripcion_id: string; nombre_institucion: string; suscripcion_estado: EstadoSuscripcion }[]
  enImplementacion: { id: string; nombre_institucion: string; implementacion: Record<string, boolean>; actualizado_en: string }[]
  actividad: { id: string; tipo: string; texto: string; creado_en: string; autor: string | null; institucion: string | null; solicitud_id: string | null; suscripcion_id: string | null }[]
  pagos: { modo: 'izipay' | 'simulado'; ipn: string }
}

function Indicador({ titulo, valor, detalle, a, alerta }: { titulo: string; valor: string | number; detalle?: string; a?: string; alerta?: boolean }) {
  const contenido = (
    <>
      <p className="text-sm text-on-surface-variant">{titulo}</p>
      <p className={unir('mt-2 text-[28px] leading-none font-bold tracking-tight', alerta && 'text-error')}>{valor}</p>
      {detalle && <p className="mt-2 text-xs text-on-surface-variant">{detalle}</p>}
    </>
  )
  const clase = 'block rounded-[20px] border border-outline-variant bg-surface p-5'
  return a ? <Link to={a} className={unir(clase, 'transition-colors hover:border-border-hover')}>{contenido}</Link> : <div className={clase}>{contenido}</div>
}

export default function Resumen() {
  const { datos: r, cargando, error } = useDatos<Resumen>('/equipo/resumen')
  if (cargando && !r) return <Cargando />
  if (error || !r) return <Aviso tono="error">{error}</Aviso>
  const c = r.conteos
  const variacion = r.ingresos.mes_anterior ? Math.round(((r.ingresos.mes - r.ingresos.mes_anterior) / r.ingresos.mes_anterior) * 100) : null

  return (
    <>
      <Encabezado titulo="Resumen" descripcion="Cómo va el negocio hoy." />
      {r.pagos.modo === 'simulado' && (
        <div className="mb-5">
          <Aviso tono="aviso" titulo="Pagos en modo de prueba">
            Izipay no está configurado (<code>PAGOS_MODO=simulado</code>): los clientes ven un botón que confirma el pago sin cobrar. En producción, configura las credenciales y la IPN en <code>{r.pagos.ipn}</code>.
          </Aviso>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Solicitudes por revisar" valor={c.solicitudes_revision} detalle={`${c.solicitudes_observadas} esperando corrección · ${c.solicitudes_borrador} borradores`} a="/equipo/solicitudes" />
        <Indicador titulo="Suscripciones activas" valor={c.activas} detalle={`${c.en_implementacion} en implementación · ${c.pendientes_pago} por pagar`} a="/equipo/suscripciones" />
        <Indicador titulo="Cobrado este mes" valor={soles(r.ingresos.mes)} detalle={variacion === null ? `Recurrente mensual: ${soles(r.ingresos.mensual_recurrente)}` : `${variacion >= 0 ? '+' : ''}${variacion}% vs. mes anterior`} />
        <Indicador titulo="Pagos vencidos" valor={c.vencidas} detalle={`${c.tickets_abiertos} tickets pendientes · ${c.clientes} clientes`} a="/equipo/suscripciones?estado=vencida" alerta={c.vencidas > 0} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Cobros por vencer (7 días)" icono={<AlarmClock size={18} strokeWidth={2} className="text-on-surface-variant" />}>
          {r.porVencer.length === 0 ? (
            <p className="text-sm text-on-surface-variant">No hay cobros por vencer esta semana.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {r.porVencer.map((p) => (
                <li key={p.id}>
                  <Link to={`/equipo/suscripciones/${p.suscripcion_id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 hover:bg-surface-hover">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{p.nombre_institucion}</p>
                      <p className="truncate text-xs text-on-surface-variant">{p.concepto}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold">{soles(p.monto)}</p>
                      <p className={unir('text-xs font-medium', p.dias < 0 ? 'text-error' : 'text-on-surface-variant')}>vence {textoDias(p.dias)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo="En implementación" icono={<Server size={18} strokeWidth={2} className="text-on-surface-variant" />}>
          {r.enImplementacion.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Ninguna institución esperando configuración.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {r.enImplementacion.map((s) => {
                const hechos = Object.values(s.implementacion).filter(Boolean).length
                return (
                  <li key={s.id}>
                    <Link to={`/equipo/suscripciones/${s.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 hover:bg-surface-hover">
                      <p className="truncate text-sm font-semibold">{s.nombre_institucion}</p>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-container-high">
                          <div className="h-full rounded-full bg-action" style={{ width: `${(hechos / 5) * 100}%` }} />
                        </div>
                        <span className="w-8 text-xs text-on-surface-variant">{hechos}/5</span>
                        <ArrowRight size={16} className="text-on-surface-variant" />
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Tarjeta>
      </div>

      <Tarjeta titulo="Actividad reciente" className="mt-6">
        {r.actividad.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Todavía no hay movimientos.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {r.actividad.map((a) => (
              <li key={a.id}>
                <Link
                  to={a.suscripcion_id ? `/equipo/suscripciones/${a.suscripcion_id}` : `/equipo/solicitudes/${a.solicitud_id}`}
                  className="-mx-2 flex flex-col gap-0.5 rounded-xl px-2 py-2.5 hover:bg-surface-hover sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <p className="min-w-0 text-sm">
                    <span className="font-semibold">{a.institucion ?? 'Solicitud'}</span>
                    <span className="text-text-secondary"> — {a.texto}</span>
                  </p>
                  <p className="shrink-0 text-xs text-on-surface-variant">{fechaHora(a.creado_en)}{a.autor && ` · ${a.autor}`}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}

