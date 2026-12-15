import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, CreditCard, FileCheck2, Receipt, Rocket, Ticket } from 'lucide-react'
import { api } from '../lib/api'
import { hace } from '../lib/formato'
import type { Notificacion } from '../lib/tipos'
import { unir } from './ui'

const ICONOS: Record<string, typeof Bell> = {
  solicitud: FileCheck2,
  pago: CreditCard,
  cobro: Receipt,
  portales: Rocket,
  implementacion: Rocket,
  ticket: Ticket,
  suscripcion: CreditCard,
}

const CADA_MINUTO = 60_000

/**
 * La campana de la barra superior: los avisos del panel (aprobaciones, pagos,
 * respuestas de soporte…). Se consulta cada minuto y al volver a la pestaña;
 * al abrirla se marcan todos como leídos.
 */
export default function Campana() {
  const navegar = useNavigate()
  const [abierta, setAbierta] = useState(false)
  const [lista, setLista] = useState<Notificacion[]>([])
  const [sinLeer, setSinLeer] = useState(0)
  const caja = useRef<HTMLDivElement>(null)

  const consultar = useCallback(() => {
    api<{ notificaciones: Notificacion[]; sinLeer: number }>('/notificaciones')
      .then((r) => {
        setLista(r.notificaciones)
        setSinLeer(r.sinLeer)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    consultar()
    const intervalo = window.setInterval(consultar, CADA_MINUTO)
    const alVolver = () => document.visibilityState === 'visible' && consultar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [consultar])

  useEffect(() => {
    if (!abierta) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierta(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setAbierta(false)
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierta])

  function abrir() {
    const nueva = !abierta
    setAbierta(nueva)
    if (nueva && sinLeer > 0) {
      void api('/notificaciones/leer', 'POST').then(() => setSinLeer(0)).catch(() => undefined)
    }
  }

  function ir(n: Notificacion) {
    setAbierta(false)
    if (n.enlace) navegar(n.enlace)
  }

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={abrir}
        aria-expanded={abierta}
        aria-label={sinLeer ? `Notificaciones (${sinLeer} sin leer)` : 'Notificaciones'}
        title="Notificaciones"
        className="relative flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant transition-colors hover:bg-surface-hover hover:text-on-surface"
      >
        <Bell size={17} strokeWidth={2} />
        {sinLeer > 0 && (
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#7752d7] ring-1 ring-background" aria-hidden="true" />
        )}
      </button>
      {abierta && (
        <div className="aparecer absolute top-12 right-0 z-30 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[8px] border border-outline-variant bg-surface shadow-lg">
          <header className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
            <p className="text-sm font-semibold">Notificaciones</p>
            {lista.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-on-surface-variant">
                <CheckCheck size={14} /> Al día
              </span>
            )}
          </header>
          {lista.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <BellOff size={24} strokeWidth={1.75} className="text-on-surface-variant" />
              <p className="mt-2 text-sm font-medium">No tienes notificaciones</p>
              <p className="mt-0.5 text-xs text-on-surface-variant">Aquí verás aprobaciones, pagos y respuestas de soporte.</p>
            </div>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto p-1.5">
              {lista.map((n) => {
                const Icono = ICONOS[n.tipo] ?? Bell
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => ir(n)}
                      className={unir('flex w-full gap-3 rounded-[8px] px-3 py-2.5 text-left hover:bg-surface-hover', !n.leida_en && 'bg-surface-container-low')}
                    >
                      <Icono size={17} strokeWidth={2} className="mt-0.5 shrink-0 text-on-surface-variant" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className={unir('text-sm', n.leida_en ? 'font-medium' : 'font-semibold')}>{n.titulo}</span>
                          {!n.leida_en && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-on-surface" />}
                        </span>
                        {n.texto && <span className="mt-0.5 line-clamp-2 block text-xs text-on-surface-variant">{n.texto}</span>}
                        <span className="mt-1 block text-[11px] text-text-muted">{hace(n.creado_en)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
