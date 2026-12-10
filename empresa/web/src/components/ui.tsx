import { useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Info, LoaderCircle, X } from 'lucide-react'
import type { Tono } from '../lib/formato'

const unir = (...clases: (string | false | null | undefined)[]) => clases.filter(Boolean).join(' ')

type Variante = 'primario' | 'secundario' | 'fantasma' | 'peligro'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-action text-on-action hover:bg-action-hover active:bg-action-active disabled:bg-action-disabled',
  secundario: 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-hover disabled:text-text-muted',
  fantasma: 'text-text-secondary hover:bg-surface-hover hover:text-on-surface disabled:text-text-muted',
  peligro: 'bg-error text-white hover:bg-[#c93a3f] disabled:opacity-50',
}

export function Boton({
  variante = 'primario',
  cargando,
  icono,
  className,
  children,
  disabled,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean; icono?: ReactNode }) {
  return (
    <button
      type="button"
      {...resto}
      disabled={disabled || cargando}
      className={unir(
        'inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed',
        VARIANTES[variante],
        className,
      )}
    >
      {cargando ? <LoaderCircle size={16} className="animate-spin" /> : icono}
      {children}
    </button>
  )
}

const CAMPO =
  'w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface placeholder:text-text-muted transition-colors hover:border-border-hover focus:border-action focus:outline-none focus:ring-4 focus:ring-focus-ring disabled:bg-surface-container disabled:text-text-secondary'

function Envoltura({ etiqueta, ayuda, error, id, children, opcional }: { etiqueta?: string; ayuda?: string; error?: string | null; id: string; children: ReactNode; opcional?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      {etiqueta && (
        <label htmlFor={id} className="text-sm font-medium text-on-surface">
          {etiqueta}
          {opcional && <span className="ml-1 font-normal text-text-muted">(opcional)</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-xs font-medium text-error">{error}</p> : ayuda && <p className="text-xs text-on-surface-variant">{ayuda}</p>}
    </div>
  )
}

type Extra = { etiqueta?: string; ayuda?: string; error?: string | null; opcional?: boolean }

export function Campo({ etiqueta, ayuda, error, opcional, className, ...resto }: InputHTMLAttributes<HTMLInputElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <input id={resto.id ?? id} {...resto} aria-invalid={Boolean(error) || undefined} className={unir(CAMPO, error && 'border-error', className)} />
    </Envoltura>
  )
}

export function Selector({ etiqueta, ayuda, error, opcional, className, children, ...resto }: SelectHTMLAttributes<HTMLSelectElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <select id={resto.id ?? id} {...resto} className={unir(CAMPO, 'pr-9', error && 'border-error', className)}>
        {children}
      </select>
    </Envoltura>
  )
}

export function AreaTexto({ etiqueta, ayuda, error, opcional, className, ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <textarea id={resto.id ?? id} rows={4} {...resto} className={unir(CAMPO, 'resize-y', error && 'border-error', className)} />
    </Envoltura>
  )
}

/** Panel blanco con el filete gris delgado del sistema de diseño. */
export function Tarjeta({ className, children, titulo, accion, icono }: { className?: string; children: ReactNode; titulo?: ReactNode; accion?: ReactNode; icono?: ReactNode }) {
  return (
    <section className={unir('rounded-[20px] border border-outline-variant bg-surface p-5 sm:p-6', className)}>
      {(titulo || accion) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-on-surface">
            {icono}
            {titulo}
          </h2>
          {accion}
        </header>
      )}
      {children}
    </section>
  )
}

const TONOS: Record<Tono, string> = {
  neutro: 'bg-surface-container text-text-secondary',
  info: 'bg-info-container text-on-info-container',
  exito: 'bg-success-container text-on-success-container',
  aviso: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  violeta: 'bg-violet-container text-on-violet-container',
}

export function Insignia({ tono = 'neutro', children }: { tono?: Tono; children: ReactNode }) {
  return <span className={unir('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', TONOS[tono])}>{children}</span>
}

export function Aviso({ tono = 'info', titulo, children, accion }: { tono?: 'info' | 'exito' | 'aviso' | 'error'; titulo?: string; children?: ReactNode; accion?: ReactNode }) {
  const Icono = tono === 'exito' ? CheckCircle2 : tono === 'info' ? Info : AlertCircle
  return (
    <div role={tono === 'error' ? 'alert' : 'status'} className={unir('flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm', TONOS[tono])}>
      <Icono size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={unir(titulo && 'mt-0.5', 'leading-relaxed opacity-90')}>{children}</div>}
      </div>
      {accion && <div className="shrink-0 self-center">{accion}</div>}
    </div>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-on-surface-variant">
      <LoaderCircle size={18} className="animate-spin" />
      {texto}
    </div>
  )
}

export function Vacio({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[20px] border border-dashed border-outline-variant px-6 py-12 text-center">
      {icono && <div className="mb-3 text-on-surface-variant">{icono}</div>}
      <p className="font-semibold text-on-surface">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-sm text-on-surface-variant">{texto}</p>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  )
}

export function Encabezado({ titulo, descripcion, accion, volver }: { titulo: ReactNode; descripcion?: ReactNode; accion?: ReactNode; volver?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {volver}
        <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-[28px]">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-on-surface-variant">{descripcion}</p>}
      </div>
      {accion && <div className="flex shrink-0 flex-wrap gap-2">{accion}</div>}
    </header>
  )
}

export function Dialogo({ abierto, titulo, onCerrar, children, ancho = 'max-w-lg' }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode; ancho?: string }) {
  useEffect(() => {
    if (!abierto) return
    const alPulsar = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [abierto, onCerrar])
  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(e) => e.stopPropagation()}
        className={unir('aparecer flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] bg-surface sombra-modal sm:rounded-[20px]', ancho)}
      >
        <header className="flex items-center justify-between gap-3 border-b border-outline-variant px-5 py-4">
          <h2 className="text-base font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-hover">
            <X size={18} strokeWidth={2} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

/** Filas «etiqueta: valor» para fichas de datos. */
export function Ficha({ filas }: { filas: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-outline-variant">
      {filas.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
          <dt className="text-on-surface-variant">{k}</dt>
          <dd className="min-w-0 break-words font-medium text-on-surface">{v || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export { unir }
