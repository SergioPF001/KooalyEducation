import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { useDatos } from '../lib/usarDatos'
import { loginDelPortal } from '../lib/formato'
import type { ResumenSuscripcion } from '../lib/tipos'

const MARCO = 'inline-flex w-full rounded-[7px] border border-outline-variant bg-surface transition-colors hover:bg-surface-hover'
const INTERIOR = 'flex h-9 w-full items-center justify-between gap-1.5 rounded-[7px] px-2.5 text-sm font-medium whitespace-nowrap text-on-surface'

/**
 * «Ir al Portal»: abre el inicio de sesión del portal de administración del
 * colegio del cliente, una vez entregado. Con varias instituciones, pregunta
 * a cuál; antes de la entrega queda deshabilitado y explica por qué.
 */
export default function BotonPortal() {
  const { datos } = useDatos<ResumenSuscripcion[]>('/suscripciones')
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false)
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  const listos = (datos ?? []).filter((s) => s.urls?.admin && (s.estado === 'activa' || s.estado === 'vencida'))

  if (listos.length === 0) {
    return (
      <span className={`${MARCO} cursor-not-allowed opacity-50 hover:shadow-none`} title="Disponible cuando tus portales estén en línea">
        <span className={INTERIOR}>
          Ir al Portal <ArrowUpRight size={16} strokeWidth={2.25} />
        </span>
      </span>
    )
  }
  if (listos.length === 1) {
    return (
      <a href={loginDelPortal(listos[0].urls.admin!)} target="_blank" rel="noreferrer" className={MARCO} title={`Portal de ${listos[0].nombre_institucion}`}>
        <span className={INTERIOR}>
          Ir al Portal <ArrowUpRight size={16} strokeWidth={2.25} />
        </span>
      </a>
    )
  }
  return (
    <div ref={caja} className="relative">
      <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className={MARCO}>
        <span className={INTERIOR}>
          Ir al Portal <ChevronDown size={15} strokeWidth={2.25} />
        </span>
      </button>
      {abierto && (
        <div className="aparecer absolute top-12 right-0 z-30 w-72 rounded-[8px] border border-outline-variant bg-surface p-1.5 shadow-lg">
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-text-muted uppercase">Elige la institución</p>
          {listos.map((s) => (
            <a
              key={s.id}
              href={loginDelPortal(s.urls.admin!)}
              target="_blank"
              rel="noreferrer"
              onClick={() => setAbierto(false)}
              className="flex items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-sm hover:bg-surface-hover"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{s.nombre_institucion}</span>
                <span className="block truncate text-xs text-on-surface-variant">{s.urls.admin!.replace(/^https?:\/\//, '')}</span>
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-on-surface-variant" />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
