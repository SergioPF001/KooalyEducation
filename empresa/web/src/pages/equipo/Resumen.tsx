import { Link } from 'react-router-dom'
import { Activity, AlarmClock, ArrowRight, ChartNoAxesCombined, CircleDollarSign, ClipboardList, CreditCard, Server } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDatos } from '../../lib/usarDatos'
import { fechaHora, soles, textoDias } from '../../lib/formato'
import type { EstadoSuscripcion } from '../../lib/tipos'
import { Aviso, Cargando, Encabezado, Metrica, Tarjeta, unir } from '../../components/ui'

interface Resumen {
  conteos: Record<string, number>
  ingresos: { mes: number; mes_anterior: number; mensual_recurrente: number }
  porVencer: { id: string; concepto: string; monto: number; vence_en: string; dias: number; suscripcion_id: string; nombre_institucion: string; suscripcion_estado: EstadoSuscripcion }[]
  enImplementacion: { id: string; nombre_institucion: string; implementacion: Record<string, boolean>; actualizado_en: string }[]
  actividad: { id: string; tipo: string; texto: string; creado_en: string; autor: string | null; institucion: string | null; solicitud_id: string | null; suscripcion_id: string | null }[]
  pagos: { modo: 'izipay' | 'inactivo' | 'simulado'; ipn: string; prueba: { cuentas: string[] } | null }
}

function CabeceraPanel({ icono, titulo, enlace }: { icono: ReactNode; titulo: string; enlace?: string }) {
  return <header className="mb-5 flex items-center justify-between gap-3">
    <h2 className="flex items-center gap-3 text-[15px] font-semibold text-on-surface">
      <span className="flex h-9 w-9 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-container-low text-text-secondary">{icono}</span>{titulo}
    </h2>
    {enlace && <Link to={enlace} className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-on-surface">Ver todo <ArrowRight size={14} /></Link>}
  </header>
}

function ComparativaIngresos({ actual, anterior, variacion }: { actual: number; anterior: number; variacion: number | null }) {
  const maximo = Math.max(actual, anterior, 1)
  return <Tarjeta className="min-h-[330px]">
    <CabeceraPanel icono={<Activity size={17} />} titulo="Ingresos de la empresa" />
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
      <strong className="text-[28px] leading-none font-semibold tracking-[-0.05em]">{soles(actual)}</strong>
      <span className={unir('text-xs font-medium', variacion === null ? 'text-on-surface-variant' : variacion >= 0 ? 'text-success' : 'text-error')}>
        {variacion === null ? 'Sin comparación disponible' : `${variacion >= 0 ? '+' : ''}${variacion}% frente al mes anterior`}
      </span>
    </div>
    <p className="mt-2 text-xs text-on-surface-variant">Cobros registrados y confirmados.</p>
    <div className="mt-9 space-y-6" role="img" aria-label={`Ingresos del mes anterior ${soles(anterior)}; ingresos de este mes ${soles(actual)}`}>
      {[
        { etiqueta: 'Mes anterior', valor: anterior, color: 'bg-[#d8d2ef]' },
        { etiqueta: 'Este mes', valor: actual, color: 'bg-[#7752d7]' },
      ].map((fila) => <div key={fila.etiqueta}>
        <div className="mb-2 flex items-center justify-between gap-4 text-xs"><span className="font-medium text-text-secondary">{fila.etiqueta}</span><span className="font-semibold tabular-nums">{soles(fila.valor)}</span></div>
        <div className="h-5 overflow-hidden rounded-[5px] bg-surface-container-low"><div className={unir('h-full rounded-[5px]', fila.color)} style={{ width: `${(fila.valor / maximo) * 100}%` }} /></div>
      </div>)}
    </div>
  </Tarjeta>
}

function EstadoOperacion({ conteos }: { conteos: Record<string, number> }) {
  const grupos = [
    { etiqueta: 'Activas', valor: conteos.activas ?? 0, color: '#7752d7', a: '/equipo/suscripciones?estado=activa' },
    { etiqueta: 'En implementación', valor: conteos.en_implementacion ?? 0, color: '#1688e8', a: '/equipo/suscripciones?estado=en_implementacion' },
    { etiqueta: 'Por pagar', valor: conteos.pendientes_pago ?? 0, color: '#f27422', a: '/equipo/suscripciones?estado=pendiente_pago' },
    { etiqueta: 'Vencidas', valor: conteos.vencidas ?? 0, color: '#d94e9b', a: '/equipo/suscripciones?estado=vencida' },
  ]
  const total = grupos.reduce((suma, g) => suma + g.valor, 0)
  let inicio = 0
  const sectores = grupos.map((g) => {
    const fin = inicio + (total ? (g.valor / total) * 100 : 0)
    const sector = `${g.color} ${inicio}% ${fin}%`
    inicio = fin
    return sector
  })
  return <Tarjeta className="min-h-[330px]">
    <CabeceraPanel icono={<CreditCard size={17} />} titulo="Estado de suscripciones" enlace="/equipo/suscripciones" />
    <div className="flex flex-col items-center gap-7 pt-2 sm:flex-row sm:justify-center lg:gap-10">
      <div className="grid h-44 w-44 shrink-0 place-items-center rounded-full" style={{ background: total ? `conic-gradient(${sectores.join(', ')})` : '#e9e9ed' }} role="img" aria-label={`${total} suscripciones en seguimiento`}>
        <div className="grid h-[132px] w-[132px] place-content-center rounded-full bg-surface text-center"><strong className="text-[31px] leading-none font-semibold tracking-[-0.05em]">{total}</strong><span className="mt-1 text-[11px] text-on-surface-variant">en seguimiento</span></div>
      </div>
      <ul className="w-full max-w-[260px] space-y-3">{grupos.map((g) => <li key={g.etiqueta}><Link to={g.a} className="flex items-center justify-between gap-5 rounded-[6px] px-1 py-1 text-xs hover:bg-surface-hover"><span className="flex items-center gap-2 text-text-secondary"><span className="h-2 w-2 rounded-full" style={{ background: g.color }} />{g.etiqueta}</span><strong className="tabular-nums text-on-surface">{g.valor}</strong></Link></li>)}</ul>
    </div>
  </Tarjeta>
}

export default function Resumen() {
  const { datos: r, cargando, error } = useDatos<Resumen>('/equipo/resumen')
  if (cargando && !r) return <Cargando />
  if (error || !r) return <Aviso tono="error">{error}</Aviso>
  const c = r.conteos
  const variacion = r.ingresos.mes_anterior ? Math.round(((r.ingresos.mes - r.ingresos.mes_anterior) / r.ingresos.mes_anterior) * 100) : null

  return <>
    <Encabezado titulo="Resumen" descripcion="Actividad comercial y operativa de Kooaly." />
    {r.pagos.modo === 'inactivo' && <div className="mb-5"><Aviso tono="aviso" titulo="El pago en línea está apagado">Faltan las credenciales de la pasarela (<code>PAGOS_MODO=inactivo</code>): los clientes ven cómo pagar por transferencia y el equipo registra esos pagos en la suscripción. Al configurarla, la URL de notificación (IPN) es <code>{r.pagos.ipn}</code>.</Aviso></div>}
    {r.pagos.prueba && <div className="mb-5"><Aviso tono="aviso" titulo="La pasarela tiene las claves de prueba">Con ellas no se cobra dinero real. Solo ven el formulario de tarjeta: {r.pagos.prueba.cuentas.join(', ') || 'ninguna cuenta'}; los demás clientes siguen viendo cómo pagar por transferencia. Pasa a producción con <code>configurar-izipay.sh</code>.</Aviso></div>}
    {r.pagos.modo === 'simulado' && <div className="mb-5"><Aviso tono="aviso" titulo="Pagos en modo de prueba">Izipay no está configurado (<code>PAGOS_MODO=simulado</code>): los clientes ven un botón que confirma el pago sin cobrar. En producción, configura las credenciales y la IPN en <code>{r.pagos.ipn}</code>.</Aviso></div>}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metrica titulo="Cobrado este mes" valor={soles(r.ingresos.mes)} detalle={variacion === null ? 'Sin comparación con el mes anterior' : `${variacion >= 0 ? '+' : ''}${variacion}% frente al mes anterior`} icono={<CircleDollarSign size={21} />} tono="violeta" />
      <Metrica titulo="Ingreso recurrente mensual" valor={soles(r.ingresos.mensual_recurrente)} detalle="Equivalente mensual de planes activos" icono={<ChartNoAxesCombined size={21} />} tono="azul" />
      <Metrica titulo="Suscripciones activas" valor={c.activas} detalle={`${c.en_implementacion} en implementación · ${c.pendientes_pago} por pagar`} icono={<CreditCard size={21} />} tono="naranja" a="/equipo/suscripciones" />
      <Metrica titulo="Solicitudes por revisar" valor={c.solicitudes_revision} detalle={`${c.solicitudes_observadas} por corregir · ${c.clientes} clientes`} icono={<ClipboardList size={21} />} tono="rosa" a="/equipo/solicitudes" />
    </div>

    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[1.25fr_1fr]"><ComparativaIngresos actual={r.ingresos.mes} anterior={r.ingresos.mes_anterior} variacion={variacion} /><EstadoOperacion conteos={c} /></div>

    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[1.25fr_1fr]">
      <Tarjeta>
        <CabeceraPanel icono={<AlarmClock size={17} />} titulo="Cobros por vencer · 7 días" enlace="/equipo/suscripciones" />
        {r.porVencer.length === 0 ? <p className="py-12 text-center text-sm text-on-surface-variant">No hay cobros por vencer esta semana.</p> : <div className="-mx-5 overflow-x-auto sm:-mx-6"><table className="w-full min-w-[530px] text-left text-xs"><thead><tr><th className="px-6 py-3">Institución</th><th className="px-4 py-3">Concepto</th><th className="px-4 py-3">Vence</th><th className="px-6 py-3 text-right">Monto</th></tr></thead><tbody>{r.porVencer.map((p) => <tr key={p.id}><td className="px-6 py-3 font-semibold"><Link to={`/equipo/suscripciones/${p.suscripcion_id}`} className="hover:underline">{p.nombre_institucion}</Link></td><td className="px-4 py-3 text-text-secondary">{p.concepto}</td><td className={unir('px-4 py-3 whitespace-nowrap', p.dias < 0 ? 'text-error' : 'text-text-secondary')}>{textoDias(p.dias)}</td><td className="px-6 py-3 text-right font-semibold tabular-nums">{soles(p.monto)}</td></tr>)}</tbody></table></div>}
      </Tarjeta>
      <Tarjeta>
        <CabeceraPanel icono={<Server size={17} />} titulo="En implementación" enlace="/equipo/suscripciones?estado=en_implementacion" />
        {r.enImplementacion.length === 0 ? <p className="py-12 text-center text-sm text-on-surface-variant">Ninguna institución espera configuración.</p> : <ul className="divide-y divide-outline-variant">{r.enImplementacion.map((s) => {
          const pasos = Object.values(s.implementacion)
          const hechos = pasos.filter(Boolean).length
          return <li key={s.id}><Link to={`/equipo/suscripciones/${s.id}`} className="flex items-center justify-between gap-4 py-3 hover:text-primary"><span className="min-w-0 truncate text-xs font-semibold">{s.nombre_institucion}</span><span className="flex shrink-0 items-center gap-3"><span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-container"><span className="block h-full rounded-full bg-[#1688e8]" style={{ width: `${pasos.length ? hechos / pasos.length * 100 : 0}%` }} /></span><span className="text-xs tabular-nums text-on-surface-variant">{hechos}/{pasos.length}</span></span></Link></li>
        })}</ul>}
      </Tarjeta>
    </div>

    <Tarjeta className="mt-6"><CabeceraPanel icono={<Activity size={17} />} titulo="Actividad reciente" />
      {r.actividad.length === 0 ? <p className="py-10 text-center text-sm text-on-surface-variant">Todavía no hay movimientos.</p> : <ul className="divide-y divide-outline-variant">{r.actividad.map((a) => <li key={a.id}><Link to={a.suscripcion_id ? `/equipo/suscripciones/${a.suscripcion_id}` : a.solicitud_id ? `/equipo/solicitudes/${a.solicitud_id}` : '/equipo'} className="flex flex-col gap-1 py-3 hover:text-primary sm:flex-row sm:items-center sm:justify-between sm:gap-4"><span className="min-w-0 text-xs"><strong>{a.institucion ?? 'Solicitud'}</strong><span className="text-text-secondary"> · {a.texto}</span></span><span className="shrink-0 text-[11px] text-on-surface-variant">{fechaHora(a.creado_en)}{a.autor && ` · ${a.autor}`}</span></Link></li>)}</ul>}
    </Tarjeta>
  </>
}
