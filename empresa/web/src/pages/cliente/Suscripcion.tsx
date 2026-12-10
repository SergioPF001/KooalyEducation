import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, CreditCard, ExternalLink, LifeBuoy, Receipt, Server } from 'lucide-react'
import { useDatos } from '../../lib/usarDatos'
import { ESTADO_COBRO, ESTADO_SUSCRIPCION, METODO_PAGO, NOMBRE_PLAN, NOMBRE_PORTAL, diasHasta, fecha, soles, textoDias } from '../../lib/formato'
import type { Portal, Suscripcion } from '../../lib/tipos'
import { Aviso, Boton, Cargando, Encabezado, Ficha, Insignia, Tarjeta, unir } from '../../components/ui'
import { Linea, Progreso } from '../../components/Seguimiento'
import PagoDialogo from '../../components/PagoDialogo'

const ic = (I: typeof Receipt) => <I size={18} strokeWidth={2} className="text-on-surface-variant" />

export function TablaCobros({ s, acciones }: { s: Suscripcion; acciones?: (c: Suscripcion['cobros'][number]) => ReactNode }) {
  if (!s.cobros.length) return <p className="text-sm text-on-surface-variant">Sin cobros todavía.</p>
  return (
    <div className="-mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-outline-variant text-left text-xs text-on-surface-variant">
            <th className="px-5 py-2 font-medium sm:px-6">Concepto</th>
            <th className="px-3 py-2 font-medium">Vence</th>
            <th className="px-3 py-2 text-right font-medium">Monto</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {acciones && <th className="px-5 py-2 sm:px-6" />}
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
              </td>
              <td className="px-3 py-3 whitespace-nowrap">{fecha(c.vence_en)}</td>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">{soles(c.monto)}</td>
              <td className="px-3 py-3">
                <Insignia tono={ESTADO_COBRO[c.estado].tono}>{c.estado === 'pagado' && c.pagado_en ? `Pagado el ${fecha(c.pagado_en)}` : ESTADO_COBRO[c.estado].texto}</Insignia>
              </td>
              {acciones && <td className="px-5 py-3 text-right sm:px-6">{acciones(c)}</td>}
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
            <span className={unir('flex h-5 w-5 shrink-0 items-center justify-center rounded-full', hecho ? 'bg-success text-white' : 'border-2 border-outline-variant')}>
              {hecho && <Check size={12} strokeWidth={3.5} />}
            </span>
            <span className={hecho ? 'text-on-surface' : 'text-on-surface-variant'}>{p.titulo}</span>
          </li>
        )
      })}
    </ul>
  )
}

export default function SuscripcionPagina() {
  const { id } = useParams()
  const { datos: s, cargando, error, recargar } = useDatos<Suscripcion>(`/suscripciones/${id}`)
  const [pagando, setPagando] = useState<string | null>(null)
  if (cargando && !s) return <Cargando />
  if (error || !s) return <Aviso tono="error">{error ?? 'No encontramos la suscripción'}</Aviso>

  const estado = ESTADO_SUSCRIPCION[s.estado]
  const pendiente = s.cobros.filter((c) => c.estado === 'pendiente').sort((a, b) => a.vence_en.localeCompare(b.vence_en))[0]
  const etapa = s.estado === 'pendiente_pago' ? 2 : s.estado === 'en_implementacion' ? 3 : 5
  const portales = (Object.keys(NOMBRE_PORTAL) as Portal[]).filter((p) => s.urls[p])

  return (
    <>
      <Encabezado
        volver={<Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Mis instituciones</Link>}
        titulo={s.nombre_institucion}
        descripcion={`Plan ${NOMBRE_PLAN[s.plan]} · ${soles(s.monto)} ${s.ciclo === 'anual' ? 'al año' : 'al mes'}`}
        accion={<Insignia tono={estado.tono}>{estado.texto}</Insignia>}
      />
      <div className="mb-6">
        <Progreso etapa={etapa} detenido={s.estado === 'vencida' || s.estado === 'suspendida'} />
      </div>

      {pendiente && s.estado !== 'cancelada' && s.estado !== 'suspendida' && (
        <div className="mb-6 flex flex-col gap-4 rounded-[20px] border border-outline-variant bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-sm text-on-surface-variant">{pendiente.concepto}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{soles(pendiente.monto)}</p>
            <p className={unir('mt-1 text-sm font-medium', diasHasta(pendiente.vence_en) < 0 ? 'text-error' : 'text-text-secondary')}>
              Vence {textoDias(diasHasta(pendiente.vence_en))} · {fecha(pendiente.vence_en)}
            </p>
          </div>
          <Boton icono={<CreditCard size={16} />} className="h-11 px-6" onClick={() => setPagando(pendiente.id)}>Pagar ahora</Boton>
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3">
        {s.estado === 'pendiente_pago' && (
          <Aviso tono="info" titulo="Último paso: el pago">Apenas se confirme, empezamos a configurar tus portales. La puesta en marcha toma de 1 a 3 días hábiles.</Aviso>
        )}
        {s.estado === 'vencida' && <Aviso tono="error" titulo="Tu pago está vencido">Ponte al día para evitar la suspensión del servicio.</Aviso>}
        {s.estado === 'suspendida' && <Aviso tono="error" titulo="Servicio suspendido">Escríbenos a soporte para reactivarlo.</Aviso>}
        {s.estado === 'cancelada' && <Aviso tono="aviso" titulo="Suscripción cancelada" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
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
                    <a href={s.urls[p]} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant px-4 py-3 hover:bg-surface-hover">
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
        </div>
        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Detalle">
            <Ficha
              filas={[
                ['Plan', NOMBRE_PLAN[s.plan]],
                ['Monto', `${soles(s.monto)} ${s.ciclo === 'anual' ? 'al año' : 'al mes'}`],
                ['Dominio', s.dominio],
                ['En servicio desde', fecha(s.inicio)],
                ['Pagado hasta', fecha(s.vence_en)],
              ]}
            />
          </Tarjeta>
          <Tarjeta titulo="Historial">
            <Linea actividad={s.actividad} />
          </Tarjeta>
          <Link to={`/soporte?nuevo=1&suscripcion=${s.id}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface px-4 text-sm font-semibold hover:bg-surface-hover">
            <LifeBuoy size={16} /> ¿Necesitas ayuda?
          </Link>
        </div>
      </div>

      {pagando && (
        <PagoDialogo
          cobroId={pagando}
          abierto
          onCerrar={() => {
            setPagando(null)
            recargar()
          }}
          onPagado={recargar}
        />
      )}
    </>
  )
}
